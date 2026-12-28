import pytest


@pytest.fixture(autouse=True)
def no_real_reporter(monkeypatch):
    """Docker Compose passes the real settings on. No test may reach the real reporter with them."""
    for name in ("AGENT_API_KEY", "AGENT_ORG_ID", "AGENT_WORKSPACE_ID", "AGENT_ID", "PAPER_KEY", "AGENT_RIVAL_ID", "AGENT_CHHOTU_ID", "AGENT_BIJLI_ID", "AGENT_RUSTAM_ID", "RIVAL_CALLS_PER_DAY", "PRESS_CALLS_PER_DAY"):
        monkeypatch.delenv(name, raising=False)
