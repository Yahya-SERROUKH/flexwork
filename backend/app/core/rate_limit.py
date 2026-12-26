import time
from collections import deque
from collections.abc import Callable
from threading import Lock


class FailureLimiter:
    """Compte les échecs récents par clé, en mémoire (un compteur par processus)."""

    def __init__(
        self,
        max_failures: int,
        window_seconds: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._max_failures = max_failures
        self._window = window_seconds
        self._clock = clock
        self._failures: dict[str, deque[float]] = {}
        self._lock = Lock()

    def is_blocked(self, key: str) -> bool:
        with self._lock:
            self._purge()
            return len(self._failures.get(key, ())) >= self._max_failures

    def record_failure(self, key: str) -> None:
        with self._lock:
            self._failures.setdefault(key, deque()).append(self._clock())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._failures.clear()

    def _purge(self) -> None:
        limit = self._clock() - self._window
        for key, moments in list(self._failures.items()):
            while moments and moments[0] <= limit:
                moments.popleft()
            if not moments:
                del self._failures[key]
