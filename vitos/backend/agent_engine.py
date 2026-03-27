"""
Agent Execution Engine
Orchestrates the P1 → P2 → P3 execution strategy for agent tool calls.
Uses OpenAI function calling with real-time WebSocket updates.
"""
import asyncio
import json
import os
import logging
from pathlib import Path
from typing import Callable, Optional
from openai import AsyncOpenAI

from agent_builder import load_agent, update_agent_scripts
from browser_bridge import run_browser_agent
from integuru_bridge import generate_script_from_har, run_script

logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))


# ─── Voice Text Normalization ─────────────────────────────────────────────────

import re

def normalize_order_id(text: str) -> str:
    """
    Normalize spoken order ID variations to QB-XXXX format.
    Handles:
      "queue bee 1001"  → QB-1001
      "QB 1001"         → QB-1001
      "Q B 1001"        → QB-1001
      "cubie 1001"      → QB-1001
      "order 1001"      → order QB-1001
      "1001"            → QB-1001 (when standalone number)
      "quickbasket 1001"→ QB-1001
    """
    # Spoken phonetic variants → QB
    text = re.sub(
        r'\b(queue\s*bee|q\s*b|cubie|cubee|quick\s*basket)\s*[-:]?\s*(\d{3,5})\b',
        lambda m: f'QB-{m.group(2)}',
        text, flags=re.IGNORECASE
    )
    # Already "QB 1001" or "QB-1001" → normalize dash
    text = re.sub(
        r'\bQB\s*[-:]?\s*(\d{3,5})\b',
        lambda m: f'QB-{m.group(1)}',
        text, flags=re.IGNORECASE
    )
    # Bare 4-digit number that looks like an order → prefix QB-
    text = re.sub(
        r'\border\s+(\d{4})\b',
        lambda m: f'order QB-{m.group(1)}',
        text, flags=re.IGNORECASE
    )
    return text

KNOWLEDGE_BASE_DIR = Path(__file__).parent / "knowledge_base"
SCRIPTS_DIR = Path(__file__).parent / "scripts"

# ─── Session Management ───────────────────────────────────────────────────────

sessions: dict = {}


def create_session(agent_id: str, customer_id: str = "C001") -> dict:
    import uuid
    session = {
        "id": str(uuid.uuid4()),
        "agent_id": agent_id,
        "customer_id": customer_id,
        "messages": [],
        "context": {
            "order_id": None,
            "order_details": None,
            "confirmed": False,
            "refund_processed": False,
        },
        "status": "active",
        "tier_history": [],
    }
    sessions[session["id"]] = session
    return session


def get_session(session_id: str) -> Optional[dict]:
    return sessions.get(session_id)


def end_session(session_id: str):
    sessions.pop(session_id, None)


# ─── Policy Loading ───────────────────────────────────────────────────────────

def load_policies(kb_names: list) -> str:
    policies = []
    for name in kb_names:
        filepath = KNOWLEDGE_BASE_DIR / f"{name}.md"
        if filepath.exists():
            policies.append(filepath.read_text())
    return "\n\n---\n\n".join(policies)


# ─── OpenAI Tools ─────────────────────────────────────────────────────────────

def _tool_key(tool: dict) -> str:
    """Get a tool's canonical key from id or name field."""
    return (tool.get("id") or tool.get("name") or "").lower().replace("-", "_")


def build_openai_tools(agent_tools: list) -> list:
    """Convert agent tool definitions to OpenAI function calling format."""
    openai_tools = []
    for tool in agent_tools:
        key = _tool_key(tool)
        desc = tool.get("description", "")

        if "get_order" in key or key == "get_order_details":
            openai_tools.append({
                "type": "function",
                "function": {
                    "name": "get_order_details",
                    "description": desc or "Fetch order details including product, price, delivery date and refund eligibility",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "order_id": {"type": "string", "description": "The order ID (e.g., QB-1001)"}
                        },
                        "required": ["order_id"]
                    }
                }
            })
        elif "customer_order" in key or key == "get_customer_orders":
            openai_tools.append({
                "type": "function",
                "function": {
                    "name": "get_customer_orders",
                    "description": desc or "Get all orders for a customer",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "customer_id": {"type": "string", "description": "The customer ID"}
                        },
                        "required": ["customer_id"]
                    }
                }
            })
        elif "refund" in key or "process_refund" in key:
            openai_tools.append({
                "type": "function",
                "function": {
                    "name": "process_refund",
                    "description": desc or "Process a refund for an eligible order",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "order_id": {"type": "string", "description": "The order ID to refund"},
                            "reason": {"type": "string", "description": "Reason for the refund"},
                            "amount": {"type": "number", "description": "Refund amount in INR"}
                        },
                        "required": ["order_id", "reason", "amount"]
                    }
                }
            })
    return openai_tools


# ─── P1: Direct API Call ──────────────────────────────────────────────────────

import httpx

async def execute_p1_get_order(order_id: str) -> dict:
    async with httpx.AsyncClient() as http:
        resp = await http.get(
            f"http://localhost:8001/api/orders/{order_id}",
            timeout=5
        )
        if resp.status_code == 200:
            return {"success": True, "data": resp.json()}
        return {"success": False, "error": resp.text}


async def execute_p1_get_customer_orders(customer_id: str) -> dict:
    async with httpx.AsyncClient() as http:
        resp = await http.get(
            f"http://localhost:8001/api/customers/{customer_id}/orders",
            timeout=5
        )
        if resp.status_code == 200:
            return {"success": True, "data": resp.json()}
        return {"success": False, "error": resp.text}


async def execute_p1_refund(order_id: str, reason: str, amount: float) -> dict:
    """P1: Try the direct refund API (may return 503 for demo)."""
    async with httpx.AsyncClient() as http:
        resp = await http.post(
            "http://localhost:8001/api/refunds/direct",
            json={"order_id": order_id, "reason": reason, "amount": amount},
            timeout=5
        )
        if resp.status_code == 200:
            return {"success": True, "data": resp.json()}
        return {"success": False, "error": resp.json().get("detail", resp.text), "status_code": resp.status_code}


# ─── P2: Integuru Script ──────────────────────────────────────────────────────

def get_p2_script_path(agent_id: str, action: str) -> Optional[str]:
    """Check if an Integuru script exists for this action."""
    script_key = f"{agent_id}_{action}"
    script_path = SCRIPTS_DIR / f"{script_key}.py"
    if script_path.exists():
        return str(script_path)
    return None


async def execute_p2_refund(script_path: str, order_id: str, reason: str) -> dict:
    """P2: Execute Integuru-generated script."""
    return await run_script(script_path, order_id, reason)


# ─── P3: Browser Agent ────────────────────────────────────────────────────────

async def execute_p3_refund(
    agent: dict,
    order_id: str,
    amount: float,
    reason: str,
    on_update: Callable,
) -> dict:
    """P3: Use browser-use to navigate the support portal and process refund."""
    # Build task from template
    tool = next((t for t in agent["tools"] if "refund" in _tool_key(t)), None)
    if tool and "browser_task_template" in tool:
        task = tool["browser_task_template"].format(
            order_id=order_id,
            amount=f"{amount:,.0f}"
        )
    else:
        task = (
            f"Go to the QuickBasket Support Portal at http://localhost:3001/support. "
            f"Search for order {order_id}. Click on the order. "
            f"Click 'Process Refund' button. Confirm the refund of ₹{amount:,.0f}. "
            f"Wait for success confirmation."
        )

    result = await run_browser_agent(
        task=task,
        agent_id=agent["id"],
        capture_har=True,
        on_update=on_update,
    )

    # If successful, trigger Integuru in background to generate P2 script
    if result.get("success") and result.get("har_path"):
        asyncio.create_task(
            _background_generate_script(
                agent_id=agent["id"],
                har_path=result["har_path"],
                action="process_refund",
                on_update=on_update,
            )
        )

    return result


async def _background_generate_script(
    agent_id: str, har_path: str, action: str, on_update: Callable
):
    """Background task: generate Integuru script after successful browser action."""
    await asyncio.sleep(1)  # Small delay to let browser close

    script_key = f"{agent_id}_{action}"
    result = await generate_script_from_har(
        har_path=har_path,
        prompt="Process a refund for a QuickBasket order via the support portal",
        script_key=script_key,
        on_update=on_update,
    )

    if result.get("success"):
        update_agent_scripts(agent_id, action, result["script_path"])
        logger.info(f"Integuru script saved: {result['script_path']}")


# ─── Main Execution Engine ────────────────────────────────────────────────────

async def process_user_message(
    session_id: str,
    user_text: str,
    on_update: Callable,
) -> None:
    """
    Main entry point for processing a voice/text message through the agent engine.
    Sends real-time updates via on_update callback.
    """
    session = get_session(session_id)
    if not session:
        await on_update({"type": "error", "message": "Session not found"})
        return

    agent = load_agent(session["agent_id"])
    policies = load_policies(agent.get("knowledge_base", []))

    # Normalize order IDs from voice speech before sending to LLM
    normalized_text = normalize_order_id(user_text)

    # Add user message
    session["messages"].append({"role": "user", "content": normalized_text})

    await on_update({"type": "thinking", "step": "Understanding your request..."})

    # Build system prompt with policies injected
    system_prompt = f"{agent['system_prompt']}\n\n## Company Policies\n{policies}"

    # Add customer context
    system_prompt += f"\n\nCurrent customer ID: {session['customer_id']}"

    try:
        tools = build_openai_tools(agent["tools"])

        # Call LLM
        response = await client.chat.completions.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4o"),
            messages=[
                {"role": "system", "content": system_prompt},
                *session["messages"]
            ],
            tools=tools,
            tool_choice="auto",
            temperature=0.3,
        )

        message = response.choices[0].message

        # Handle pure text response (question/confirmation/info)
        if message.content and not message.tool_calls:
            session["messages"].append({"role": "assistant", "content": message.content})
            await on_update({"type": "agent_message", "text": message.content, "should_speak": True})
            return

        # Handle tool calls
        if message.tool_calls:
            # Add assistant message with tool calls
            session["messages"].append(message)

            for tool_call in message.tool_calls:
                fn_name = tool_call.function.name
                fn_args = json.loads(tool_call.function.arguments)

                await on_update({
                    "type": "thinking",
                    "step": f"Using tool: {fn_name}..."
                })

                tool_result = await _dispatch_tool(
                    fn_name, fn_args, agent, session, on_update
                )

                session["messages"].append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": json.dumps(tool_result),
                })

            # Get final response after tool execution
            final_response = await client.chat.completions.create(
                model=os.getenv("OPENAI_MODEL", "gpt-4o"),
                messages=[
                    {"role": "system", "content": system_prompt},
                    *session["messages"]
                ],
                temperature=0.3,
            )

            final_text = final_response.choices[0].message.content
            session["messages"].append({"role": "assistant", "content": final_text})
            await on_update({"type": "agent_message", "text": final_text, "should_speak": True})

    except Exception as e:
        logger.error(f"Agent engine error: {e}", exc_info=True)
        await on_update({"type": "error", "message": f"Agent encountered an error: {str(e)[:100]}"})


async def _dispatch_tool(
    fn_name: str, fn_args: dict, agent: dict, session: dict, on_update: Callable
) -> dict:
    """Dispatch a tool call to the appropriate executor."""

    if fn_name == "get_order_details":
        order_id = fn_args["order_id"]
        result = await execute_p1_get_order(order_id)
        if result["success"]:
            session["context"]["order_id"] = order_id
            session["context"]["order_details"] = result["data"]
        return result.get("data", result)

    elif fn_name == "get_customer_orders":
        customer_id = fn_args.get("customer_id", session["customer_id"])
        result = await execute_p1_get_customer_orders(customer_id)
        return result.get("data", result)

    elif fn_name == "process_refund":
        order_id = fn_args["order_id"]
        reason = fn_args.get("reason", "Customer requested refund")
        amount = fn_args.get("amount", 0)
        return await _execute_refund_with_tiers(
            order_id, reason, amount, agent, session, on_update
        )

    return {"error": f"Unknown tool: {fn_name}"}


async def _execute_refund_with_tiers(
    order_id: str,
    reason: str,
    amount: float,
    agent: dict,
    session: dict,
    on_update: Callable,
) -> dict:
    """Try P1 → P2 → P3 for refund execution."""

    # ── P1: Direct API ────────────────────────────────────────────────────────
    await on_update({
        "type": "tier_update",
        "tier": "P1",
        "message": "Attempting via internal API...",
        "status": "trying"
    })

    p1_result = await execute_p1_refund(order_id, reason, amount)
    if p1_result["success"]:
        session["tier_history"].append("P1")
        session["context"]["refund_processed"] = True
        await on_update({"type": "tier_success", "tier": "P1"})
        return p1_result["data"]

    await on_update({
        "type": "tier_update",
        "tier": "P1",
        "message": f"API unavailable ({p1_result.get('error', 'unknown error')})",
        "status": "failed"
    })

    # ── P2: Integuru Script ───────────────────────────────────────────────────
    script_path = get_p2_script_path(agent["id"], "process_refund")
    if script_path:
        await on_update({
            "type": "tier_update",
            "tier": "P2",
            "message": "Using cached automation script (Integuru)...",
            "status": "trying"
        })

        p2_result = await execute_p2_refund(script_path, order_id, reason)
        if p2_result["success"]:
            session["tier_history"].append("P2")
            session["context"]["refund_processed"] = True
            await on_update({"type": "tier_success", "tier": "P2"})
            return p2_result.get("result", {"status": "Processed", "message": "Refund processed via automation script"})

        await on_update({
            "type": "tier_update",
            "tier": "P2",
            "message": "Script execution failed, trying browser...",
            "status": "failed"
        })
    else:
        await on_update({
            "type": "tier_update",
            "tier": "P2",
            "message": "No cached script available yet",
            "status": "skipped"
        })

    # ── P3: Browser Agent ─────────────────────────────────────────────────────
    await on_update({
        "type": "tier_update",
        "tier": "P3",
        "message": "Launching browser agent to automate the support portal...",
        "status": "trying"
    })

    p3_result = await execute_p3_refund(agent, order_id, amount, reason, on_update)

    if p3_result["success"]:
        session["tier_history"].append("P3")
        session["context"]["refund_processed"] = True
        await on_update({"type": "tier_success", "tier": "P3"})
        return {
            "status": "Processed",
            "order_id": order_id,
            "amount": amount,
            "message": "Refund processed via browser automation",
            "tier": "P3"
        }

    # All tiers failed → escalate
    await on_update({
        "type": "escalated",
        "message": "Unable to process automatically. Connecting you to a human agent."
    })
    return {"error": "All tiers failed", "escalated": True}
