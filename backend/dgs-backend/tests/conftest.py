"""Jeder Test bekommt eine leere Datenbank und ein frisches Limit, damit sich Tests nicht beeinflussen."""
import pytest

from app.main import app, get_limiter, get_store
from app.security import RateLimiter
from app.store import Store


@pytest.fixture(autouse=True)
def frische_infrastruktur():
    store = Store(":memory:")
    limiter = RateLimiter()
    app.dependency_overrides[get_store] = lambda: store
    app.dependency_overrides[get_limiter] = lambda: limiter
    yield store
    app.dependency_overrides.pop(get_store, None)
    app.dependency_overrides.pop(get_limiter, None)
