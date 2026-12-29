"""The only place that asks Sarvam for anything. A call with a voice agent then runs in press.py."""

import asyncio
import base64
import json
import os
import time

import httpx

from .languages import Voice, scripts_in

BASE_URL = "https://api.sarvam.ai"
AGENTS_URL = "https://apps.sarvam.ai/api/app-runtime"  # Voice Agents, which has its own address and its own key
EDITORS_URL = "https://chat.sarvamclaw.sarvam.ai"  # Managed Agents, which takes the normal key
EDITOR = "akhada-samachar-editor"
READ_SECONDS = 40  # a photo of one page took 5 to 9 seconds in tests


# In 25 spoken phrases, every full sentence scored 0.997 or more and was right. Single words that were
# taken for another language mostly scored 0.97 or less.
SURE_OF_LANGUAGE = 0.98


class SarvamError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


class Sarvam:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None, poll_seconds: float = 1) -> None:
        self._poll_seconds = poll_seconds
        self._http = httpx.AsyncClient(base_url=BASE_URL, timeout=20, transport=transport)

    async def close(self) -> None:
        await self._http.aclose()

    async def _post(self, path: str, **body) -> dict:
        return await self._send("POST", path, **body)

    async def _send(self, method: str, path: str, **body) -> dict:
        key = os.environ.get("SARVAM_API_KEY", "").strip()
        if not key:
            raise SarvamError(503, "SARVAM_API_KEY is not set on the backend.")
        return await self._ask(method, path, {"api-subscription-key": key}, **body)

    async def call_address(self, key: str, org: str, workspace: str, app: str) -> str:
        """The signed WebSocket address for one call with a voice agent. Asking for it starts no call."""
        path = f"{AGENTS_URL}/orgs/{org}/workspaces/{workspace}/apps/{app}/url"
        url = (await self._ask("GET", path, {"X-API-Key": key}, params={"interaction_type": "call"})).get("url")
        if not isinstance(url, str) or not url:
            raise SarvamError(502, "Sarvam sent no address for the call.")
        return url

    async def find_editor(self, name: str) -> str:
        """Looks up the agent of the morning paper on Managed Agents. This starts no run and costs nothing."""
        key = os.environ.get("SARVAM_API_KEY", "").strip()
        rows = (await self._ask("GET", f"{EDITORS_URL}/v2/agents", {"Authorization": f"Bearer {key}", "X-Panja-Origin": "managed_agents"})).get("data")
        if not any(isinstance(row, dict) and row.get("name") == name for row in rows or []):
            raise SarvamError(502, "The agent was not found.")
        return "Ready. No run was started."

    async def _ask(self, method: str, path: str, headers: dict[str, str], **body) -> dict:
        try:
            response = await self._http.request(method, path, headers=headers, **body)
        except httpx.TimeoutException as error:
            raise SarvamError(504, "Sarvam took too long to answer.") from error
        except httpx.HTTPError as error:
            raise SarvamError(502, "Could not reach Sarvam.") from error
        try:
            data = response.json()
        except ValueError:
            data = None
        if response.is_error:
            detail = data.get("error") if isinstance(data, dict) else None
            message = detail.get("message") if isinstance(detail, dict) else None
            raise SarvamError(502, f"Sarvam returned {response.status_code}" + (f": {message}" if message else "."))
        if not isinstance(data, dict):
            raise SarvamError(502, "Sarvam sent a reply we could not read.")
        return data

    async def chat(self, system: str, user: str, shape: dict | None = None, most_tokens: int = 200, model: str = "sarvam-105b") -> str:
        """`shape` is a response_format, for a reply that must be JSON of a fixed form."""
        data = await self._post(
            "/v2/chat/completions",
            json={
                "model": model,
                # Thinking is on by default and can use up every token before the
                # answer is written. The docs say null turns it off, but on /v2
                # only "none" does (checked live on 2026-12-25).
                "reasoning_effort": "none",
                "max_tokens": most_tokens,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                **({"response_format": shape} if shape else {}),
            },
        )
        choices = data.get("choices") or [{}]
        text = ((choices[0].get("message") or {}).get("content") or "").strip()
        if not text:
            raise SarvamError(502, "Sarvam returned an empty line.")
        return text

    async def speak(self, text: str, language: str, voice: Voice, codec: str = "mp3") -> bytes:
        data = await self._post(
            "/text-to-speech",
            json={
                "text": text,
                "model": "bulbul:v4-flash",
                "language_code": language,
                **voice._asdict(),
                "output_audio_codec": codec,
                "enable_preprocessing": True,
            },
        )
        audios = data.get("audios") or []
        if not audios:
            raise SarvamError(502, "Sarvam returned no audio.")
        return base64.b64decode(audios[0])

    async def transcribe(self, audio: bytes, language: str, kind: str = "audio/mpeg") -> tuple[str, str | None]:
        """The words, and the language Saaras heard. The language is None unless it was "unknown" before and Saaras is sure now."""
        data = await self._post(
            "/speech-to-text",
            files={"file": ("clip", audio, kind)},
            data={"model": "saaras:v4", "mode": "transcribe", "language_code": language},
        )
        text = data.get("transcript") or ""
        # The other scripts each belong to one of our languages, so there the writing settles it.
        shared = scripts_in(text) & {"LATIN", "DEVANAGARI"}
        sure = not shared or (data.get("language_probability") or 0) >= SURE_OF_LANGUAGE
        return text, data.get("language_code") if sure else None

    async def dictate(self, audio: bytes, kind: str, rules: str, context: str) -> tuple[str, str]:
        """Sarvam Dictate: the tidy text and the raw words. Both are empty if nobody spoke. Clips up to 30 seconds."""
        data = await self._post(
            "/v2/dictate",
            files={"file": ("note", audio, kind)},
            data={
                "language_code": "auto",
                "mode": "transcribe",
                "style": json.dumps({"preset": "clean", "rules": rules}),
                "context": json.dumps({"text": context}),
            },
        )
        return (data.get("text") or "").strip(), (data.get("transcript") or "").strip()

    async def extract(self, photo: bytes, kind: str, shape: dict) -> object:
        """Sarvam Document AI: the fields in `shape`, read from a photo of a page. A job, so this waits for it."""
        jobs = "/doc-ai/v1/job"
        job = await self._post(f"{jobs}/extract", files={"file": ("page.jpg", photo, kind)}, data={"schema": json.dumps(shape)})
        job_id, status = job.get("job_id"), job.get("status")
        until = time.monotonic() + READ_SECONDS
        while status in ("pending", "running"):
            if time.monotonic() > until:
                raise SarvamError(504, "Sarvam took too long to read the photo.")
            await asyncio.sleep(self._poll_seconds)
            status = (await self._send("GET", f"{jobs}/{job_id}/status")).get("status")
        if status != "completed":
            raise SarvamError(502, "Sarvam could not read the photo.")
        return (await self._send("GET", f"{jobs}/{job_id}/results")).get("result")

    async def translate(self, text: str, source: str, target: str, mode: str = "modern-colloquial") -> str:
        data = await self._post(
            "/translate",
            json={
                "input": text,
                "model": "mayura:v1",
                "mode": mode,
                "source_language_code": source,
                "target_language_code": target,
            },
        )
        return data.get("translated_text") or ""

    async def probability(self, state: str, question: str, yes: str, no: str) -> float:
        """Sarvam Prism: how likely the answer to a yes/no question is yes."""
        data = await self._post(
            "/v2/systemone",
            json={
                "model": "sarvam-prism",
                "state": state,
                "questions": {
                    "answer": {"type": "noul", "instructions": question, "criteria": {"true": yes, "false": no}}
                },
            },
        )
        try:
            return float(data["answers"]["answer"]["noul"])
        except (KeyError, TypeError, ValueError) as error:
            raise SarvamError(502, "Sarvam sent a decision we could not read.") from error
