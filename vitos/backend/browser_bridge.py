"""
Browser Bridge — wraps browser-use Agent for executing browser automation tasks.
Supports HAR capture using browser-use's native BrowserProfile.record_har_path.
"""
import asyncio
import os
import sys
import json
import uuid
import logging
from pathlib import Path
from typing import Callable, Optional

logger = logging.getLogger(__name__)

# Add browser-use to path
BROWSER_USE_PATH = Path(__file__).parent.parent.parent / "browser-use"
if str(BROWSER_USE_PATH) not in sys.path:
    sys.path.insert(0, str(BROWSER_USE_PATH))

HAR_DIR = Path(__file__).parent / "har_captures"
HAR_DIR.mkdir(parents=True, exist_ok=True)


async def run_browser_agent(
    task: str,
    agent_id: str,
    capture_har: bool = True,
    on_update: Optional[Callable] = None,
) -> dict:
    """
    Run a browser-use agent to complete a task.
    Returns dict with success, result, and har_path if captured.
    """
    try:
        from browser_use import Agent, BrowserProfile
        from browser_use.llm.openai.chat import ChatOpenAI
    except ImportError as e:
        logger.error(f"Failed to import browser_use: {e}")
        return {"success": False, "error": str(e), "har_path": None}

    har_path = None
    if capture_har:
        har_path = str(HAR_DIR / f"{agent_id}_{uuid.uuid4().hex[:8]}.har")

    if on_update:
        await on_update({
            "type": "browser_launched",
            "message": f"Opening browser for automation...",
            "url": "http://localhost:3001/support"
        })

    try:
        llm = ChatOpenAI(model=os.getenv("OPENAI_MODEL", "gpt-4o"))

        # Always run with a visible browser (headless=False)
        profile_kwargs = {"headless": False}
        if capture_har and har_path:
            profile_kwargs["record_har_path"] = har_path

        try:
            browser_profile = BrowserProfile(**profile_kwargs)
        except Exception as e:
            logger.warning(f"BrowserProfile setup failed, using defaults: {e}")
            browser_profile = BrowserProfile(headless=False)

        agent = Agent(task=task, llm=llm, browser_profile=browser_profile)

        if on_update:
            await on_update({
                "type": "browser_action",
                "message": "Browser agent is navigating the support portal..."
            })

        result = await agent.run()
        result_str = str(result)

        if on_update:
            await on_update({
                "type": "browser_action",
                "message": "Browser agent completed the task successfully"
            })

        return {
            "success": True,
            "result": result_str,
            "har_path": har_path if (capture_har and Path(har_path).exists()) else None,
        }

    except Exception as e:
        logger.error(f"Browser agent failed: {e}")
        if on_update:
            await on_update({
                "type": "browser_action",
                "message": f"Browser agent encountered an error: {str(e)[:100]}"
            })
        return {"success": False, "error": str(e), "har_path": None}
