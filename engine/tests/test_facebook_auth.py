import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from flipfinder.sources.collector import AccessBlocked, sign_in_facebook
from playwright.async_api import Error as PlaywrightError


@pytest.fixture
def login(monkeypatch):
    monkeypatch.setenv("FACEBOOK_EMAIL", "collector@example.invalid")
    monkeypatch.setenv("FACEBOOK_PASSWORD", "fixture-password-never-log")
    monkeypatch.setattr(asyncio, "sleep", AsyncMock())
    page = MagicMock()
    page.url = "https://www.facebook.com/login/"
    page.goto = AsyncMock(return_value=SimpleNamespace(status=200))
    nodes = {
        selector: MagicMock(
            fill=AsyncMock(), click=AsyncMock(), inner_text=AsyncMock(return_value="Log in")
        )
        for selector in ("body", "input#email", "input#pass", 'button[name="login"]')
    }
    page.locator.side_effect = nodes.__getitem__

    async def complete(*args, **kwargs):
        page.url = "https://www.facebook.com/"

    page.wait_for_url = AsyncMock(side_effect=complete)
    return page, nodes


def test_unconfigured_authentication_does_not_navigate(login, monkeypatch):
    page, _ = login
    monkeypatch.delenv("FACEBOOK_EMAIL")
    monkeypatch.delenv("FACEBOOK_PASSWORD")
    asyncio.run(sign_in_facebook(page))
    page.goto.assert_not_called()
    monkeypatch.setenv("FACEBOOK_EMAIL", "collector@example.invalid")
    with pytest.raises(AccessBlocked, match="Both Facebook secrets"):
        asyncio.run(sign_in_facebook(page))
    page.goto.assert_not_called()


def test_normal_login_is_single_attempt_without_state_export(login, capsys):
    page, nodes = login
    asyncio.run(sign_in_facebook(page))
    page.goto.assert_awaited_once()
    nodes["input#email"].fill.assert_awaited_once_with("collector@example.invalid", timeout=10000)
    nodes["input#pass"].fill.assert_awaited_once_with("fixture-password-never-log", timeout=10000)
    nodes['button[name="login"]'].click.assert_awaited_once()
    page.context.storage_state.assert_not_called()
    assert capsys.readouterr().out == ""


@pytest.mark.parametrize(
    "url,status",
    [
        ("https://www.facebook.com/checkpoint/", 200),
        ("https://www.facebook.com/two_step_verification/", 200),
        ("https://www.facebook.com/login/", 403),
        ("https://external.example/login/", 200),
    ],
)
def test_denial_checkpoint_and_untrusted_origin_stop_before_credentials(login, url, status):
    page, nodes = login
    page.url = url
    page.goto.return_value = SimpleNamespace(status=status)
    with pytest.raises(AccessBlocked):
        asyncio.run(sign_in_facebook(page))
    page.goto.assert_awaited_once()
    nodes["input#email"].fill.assert_not_called()
    nodes["input#pass"].fill.assert_not_called()


def test_login_failure_redacts_context_and_never_retries(login, capsys):
    page, nodes = login
    nodes["input#pass"].fill.side_effect = PlaywrightError("fixture-password-never-log")
    with pytest.raises(AccessBlocked) as error:
        asyncio.run(sign_in_facebook(page))
    assert "fixture-password" not in str(error.value)
    assert error.value.__suppress_context__
    assert capsys.readouterr().out == ""
    page.goto.assert_awaited_once()
    nodes['button[name="login"]'].click.assert_not_called()


def test_checkpoint_after_submit_stops_before_collection(login):
    page, nodes = login

    async def checkpoint(*args, **kwargs):
        page.url = "https://www.facebook.com/two_factor/"

    page.wait_for_url.side_effect = checkpoint
    with pytest.raises(AccessBlocked):
        asyncio.run(sign_in_facebook(page))
    nodes['button[name="login"]'].click.assert_awaited_once()
    page.goto.assert_awaited_once()
