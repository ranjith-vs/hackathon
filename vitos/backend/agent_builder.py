"""
Agent Builder — takes an admin prompt and uses GPT-4o to generate a structured agent definition.
"""
import json
import os
import uuid
from datetime import datetime
from openai import AsyncOpenAI
from pathlib import Path

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
AGENTS_DIR = Path(__file__).parent / "agents"

BUILDER_SYSTEM_PROMPT = """You are an expert AI Agent Architect. Your job is to generate precise, structured agent definitions from a high-level description.

Given a description of a customer support use case, generate a complete agent JSON definition.

The agent definition must include:
- id: kebab-case unique identifier
- name: human-friendly name
- description: what the agent does
- trigger_intents: list of phrases that trigger this agent
- system_prompt: detailed LLM instructions for the agent
- tools: list of tool definitions (API endpoints or actions)
- browser_agent_config: browser automation settings
- confirmation_required: whether user confirmation is needed before actions
- escalation_threshold: number of failed attempts before escalating to human

Return ONLY a valid JSON object, no markdown.
"""

async def build_agent(prompt: str, platform_name: str, platform_url: str) -> dict:
    """Build an agent definition from a natural language prompt."""

    user_message = f"""
Platform: {platform_name}
Support Portal URL: {platform_url}
Description: {prompt}

Generate a complete agent definition for this use case.
"""

    response = await client.chat.completions.create(
        model=os.getenv("OPENAI_MODEL", "gpt-4o"),
        messages=[
            {"role": "system", "content": BUILDER_SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        response_format={"type": "json_object"},
        temperature=0.3,
    )

    agent_data = json.loads(response.choices[0].message.content)

    # Ensure required fields
    if "id" not in agent_data:
        agent_data["id"] = str(uuid.uuid4())[:8]
    agent_data["created_at"] = datetime.now().isoformat()
    agent_data["status"] = "active"
    agent_data.setdefault("integuru_scripts", {})
    agent_data.setdefault("icon", "🤖")
    agent_data.setdefault("color", "#6366f1")

    return agent_data


def save_agent(agent: dict) -> str:
    """Save agent to JSON file, returns the agent id."""
    agent_id = agent["id"]
    filepath = AGENTS_DIR / f"{agent_id}.json"
    AGENTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(filepath, "w") as f:
        json.dump(agent, f, indent=2)
    return agent_id


def load_agent(agent_id: str) -> dict:
    """Load agent from JSON file."""
    filepath = AGENTS_DIR / f"{agent_id}.json"
    if not filepath.exists():
        raise FileNotFoundError(f"Agent {agent_id} not found")
    with open(filepath) as f:
        return json.load(f)


def list_agents() -> list:
    """List all saved agents."""
    agents = []
    AGENTS_DIR.mkdir(parents=True, exist_ok=True)
    for filepath in AGENTS_DIR.glob("*.json"):
        try:
            with open(filepath) as f:
                agents.append(json.load(f))
        except Exception:
            pass
    return sorted(agents, key=lambda a: a.get("created_at", ""), reverse=True)


def delete_agent(agent_id: str) -> bool:
    filepath = AGENTS_DIR / f"{agent_id}.json"
    if filepath.exists():
        filepath.unlink()
        return True
    return False


def update_agent_scripts(agent_id: str, script_key: str, script_path: str):
    """Update an agent's integuru_scripts map."""
    agent = load_agent(agent_id)
    agent.setdefault("integuru_scripts", {})[script_key] = script_path
    save_agent(agent)
