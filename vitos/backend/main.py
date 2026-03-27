"""
Vitos Backend — Agent-as-a-Service Platform
FastAPI server on port 8000
Handles: Agent CRUD, Agent Building, Voice WebSocket Sessions
"""
import sys
from pathlib import Path

# Ensure browser-use and Integuru are importable
_root = Path(__file__).parent.parent.parent
for _p in [str(_root / "browser-use"), str(_root / "Integuru")]:
    if _p not in sys.path:
        sys.path.insert(0, _p)

import json
import logging
import os
from pathlib import Path
from typing import Optional

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv(Path(__file__).parent.parent.parent / ".env")

from agent_builder import build_agent, save_agent, load_agent, list_agents, delete_agent
from agent_engine import create_session, get_session, end_session, process_user_message

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Vitos API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "Vitos API", "port": 8000}


# ─── Agent Registry ───────────────────────────────────────────────────────────

@app.get("/api/agents")
def get_agents():
    return list_agents()

@app.get("/api/agents/{agent_id}")
def get_agent(agent_id: str):
    try:
        return load_agent(agent_id)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Agent not found")

@app.delete("/api/agents/{agent_id}")
def remove_agent(agent_id: str):
    if delete_agent(agent_id):
        return {"message": "Agent deleted"}
    raise HTTPException(status_code=404, detail="Agent not found")


# ─── Agent Builder ────────────────────────────────────────────────────────────

class BuildAgentRequest(BaseModel):
    prompt: str
    platform_name: str = "QuickBasket"
    platform_url: str = "http://localhost:3001/support"

class BuildAgentResponse(BaseModel):
    agent: dict
    agent_id: str

@app.post("/api/agents/build", response_model=BuildAgentResponse)
async def build_agent_endpoint(request: BuildAgentRequest):
    try:
        agent = await build_agent(
            prompt=request.prompt,
            platform_name=request.platform_name,
            platform_url=request.platform_url,
        )
        agent_id = save_agent(agent)
        return {"agent": agent, "agent_id": agent_id}
    except Exception as e:
        logger.error(f"Agent build failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ─── Streaming Agent Build via WebSocket ──────────────────────────────────────

@app.websocket("/ws/build/{client_id}")
async def build_agent_ws(websocket: WebSocket, client_id: str):
    """
    Streams agent build progress step by step.
    Client sends: {"prompt": "...", "platform_name": "...", "platform_url": "..."}
    Server streams: {"type": "step", "step": "...", "progress": 0-100}
    """
    await websocket.accept()

    async def send(msg: dict):
        await websocket.send_json(msg)

    try:
        data = await websocket.receive_json()
        prompt = data.get("prompt", "")
        platform_name = data.get("platform_name", "QuickBasket")
        platform_url = data.get("platform_url", "http://localhost:3001/support")

        # Streaming build steps
        steps = [
            (10, "Analyzing requirements..."),
            (25, "Discovering available tools..."),
            (40, "Mapping API endpoints..."),
            (55, "Defining tool schemas..."),
            (70, "Configuring browser agent..."),
            (85, "Writing system prompt..."),
            (95, "Finalizing agent definition..."),
        ]

        for progress, step in steps:
            import asyncio
            await asyncio.sleep(0.5)
            await send({"type": "step", "step": step, "progress": progress})

        agent = await build_agent(prompt, platform_name, platform_url)
        agent_id = save_agent(agent)

        await send({
            "type": "complete",
            "progress": 100,
            "agent": agent,
            "agent_id": agent_id,
            "message": f"Agent '{agent.get('name')}' created successfully!"
        })

    except WebSocketDisconnect:
        pass
    except Exception as e:
        await websocket.send_json({"type": "error", "message": str(e)})


# ─── Voice Session WebSocket ──────────────────────────────────────────────────

@app.websocket("/ws/voice/{session_id}")
async def voice_session_ws(websocket: WebSocket, session_id: str):
    """
    Handles real-time voice agent sessions.

    Client sends:
      {"type": "start_session", "agent_id": "...", "customer_id": "C001"}
      {"type": "user_message", "text": "I want a refund for QB-1001"}
      {"type": "end_session"}

    Server sends:
      {"type": "session_started", "session_id": "..."}
      {"type": "thinking", "step": "..."}
      {"type": "tier_update", "tier": "P1/P2/P3", "message": "...", "status": "trying|failed|skipped"}
      {"type": "tier_success", "tier": "P1/P2/P3"}
      {"type": "browser_launched", "message": "..."}
      {"type": "browser_action", "message": "..."}
      {"type": "integuru_generating", "message": "..."}
      {"type": "integuru_done", "message": "..."}
      {"type": "agent_message", "text": "...", "should_speak": true}
      {"type": "escalated", "message": "..."}
      {"type": "error", "message": "..."}
    """
    await websocket.accept()
    current_session_id = None

    async def send(msg: dict):
        try:
            await websocket.send_json(msg)
        except Exception:
            pass

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "start_session":
                agent_id = data.get("agent_id", "quickbasket-refund-agent")
                customer_id = data.get("customer_id", "C001")

                # Validate agent exists
                try:
                    load_agent(agent_id)
                except FileNotFoundError:
                    await send({"type": "error", "message": f"Agent {agent_id} not found"})
                    continue

                session = create_session(agent_id, customer_id)
                current_session_id = session["id"]

                await send({
                    "type": "session_started",
                    "session_id": current_session_id,
                    "agent_id": agent_id,
                    "message": "Voice session started. How can I help you today?"
                })

            elif msg_type == "user_message":
                if not current_session_id:
                    await send({"type": "error", "message": "No active session. Start a session first."})
                    continue

                user_text = data.get("text", "").strip()
                if not user_text:
                    continue

                await process_user_message(
                    session_id=current_session_id,
                    user_text=user_text,
                    on_update=send,
                )

            elif msg_type == "end_session":
                if current_session_id:
                    end_session(current_session_id)
                    current_session_id = None
                await send({"type": "session_ended", "message": "Session ended. Goodbye!"})
                break

    except WebSocketDisconnect:
        if current_session_id:
            end_session(current_session_id)
    except Exception as e:
        logger.error(f"Voice session error: {e}", exc_info=True)
        await send({"type": "error", "message": str(e)})


if __name__ == "__main__":
    port = int(os.getenv("VITOS_BACKEND_PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
