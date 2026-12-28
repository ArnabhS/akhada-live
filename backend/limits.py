"""Keeps a shared link from draining the Sarvam credits.

Counts live in memory: there is one backend instance, and a restart only resets them.
"""

import os
import time
from collections import defaultdict

from fastapi import HTTPException
from starlette.requests import HTTPConnection

WINDOW_SECONDS = 60


def _number(name: str, default: int) -> int:
    return int(os.environ.get(name) or default)


class Limits:
    def __init__(self, per_minute: int | None = None, per_day: int | None = None, per_day_each: int | None = None) -> None:
        """Without numbers these are the limits on Sarvam calls."""
        self.per_minute = per_minute or _number("CALLS_PER_MINUTE", 40)
        self.per_day = per_day or _number("CALLS_PER_DAY", 3000)
        self.per_day_each = per_day_each or _number("CALLS_PER_DAY_EACH", 600)
        self.proxy_hops = _number("TRUSTED_PROXY_HOPS", 0)
        self._window = 0
        self._day = 0
        self._by_ip: dict[str, int] = defaultdict(int)
        self._today = 0
        self._today_by_ip: dict[str, int] = defaultdict(int)

    def client_ip(self, request: HTTPConnection) -> str:
        """The address our own proxies added. Entries further left can be faked."""
        chain = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",") if part.strip()]
        if self.proxy_hops and len(chain) >= self.proxy_hops:
            return chain[-self.proxy_hops]
        return request.client.host if request.client else "unknown"

    def has_room(self, request: HTTPConnection) -> bool:
        """Whether one more call would be allowed now. Counts nothing."""
        self._turn(time.time())
        ip = self.client_ip(request)
        used, today = self._by_ip.get(ip, 0), self._today_by_ip.get(ip, 0)
        return used < self.per_minute and self._today < self.per_day and today < self.per_day_each

    def _turn(self, now: float) -> None:
        """Starts counting again when a new minute or day begins."""
        if (window := int(now // WINDOW_SECONDS)) != self._window:
            self._window = window
            self._by_ip.clear()
        if (day := int(now // 86400)) != self._day:
            self._day = day
            self._today = 0
            self._today_by_ip.clear()

    def spend(self, request: HTTPConnection, calls: int = 1) -> None:
        now = time.time()
        self._turn(now)
        ip = self.client_ip(request)
        if self._by_ip[ip] + calls > self.per_minute:
            wait = WINDOW_SECONDS - int(now % WINDOW_SECONDS)
            raise HTTPException(429, f"Too many requests. Try again in {wait} seconds.", {"Retry-After": str(wait)})
        if self._today + calls > self.per_day or self._today_by_ip[ip] + calls > self.per_day_each:
            raise HTTPException(429, "Today's commentary limit is used up. Rep counting still works.")
        self._by_ip[ip] += calls
        self._today += calls
        self._today_by_ip[ip] += calls
