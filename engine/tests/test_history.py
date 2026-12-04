import json
import sqlite3
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest
from flipfinder.history import restore_history
from flipfinder.pipeline import publish, verify_pages


@pytest.fixture
def remote(monkeypatch, tmp_path):
    source = tmp_path / "input.json"
    source.write_text(
        json.dumps(
            [
                dict(
                    id="1",
                    marketplace="trademe",
                    title="Camera",
                    url="https://www.trademe.co.nz/a/marketplace/listing/1",
                    price_cents=5000,
                )
            ]
        )
    )
    snapshot = tmp_path / "snapshot.sqlite"
    publish(snapshot, tmp_path / "out.json", source)
    state = {
        "fault": None,
        "branch": "main",
        "runs": [
            {"databaseId": 12, "name": "Daily discovery and Pages", "workflowName": "Publish site"}
        ],
        "fetch_runs": [],
        "workflow": "Daily discovery and Pages",
        "calls": [],
        "snapshots": {},
    }

    def run(arguments, **kwargs):
        state["calls"].append(arguments)
        if arguments[1:3] == ["run", "list"]:
            return SimpleNamespace(
                stdout=json.dumps(
                    state["fetch_runs"]
                    if arguments[arguments.index("--workflow") + 1] == "fetch.yml"
                    else state["runs"]
                )
            )
        if arguments[1:3] == ["run", "view"]:
            return SimpleNamespace(
                stdout=json.dumps(
                    dict(
                        name="Daily discovery and Pages"
                        if arguments[3] == "12"
                        else state["workflow"],
                        workflowName="Publish site",
                        headBranch=state["branch"],
                        conclusion="success",
                    )
                )
            )
        if state["fault"] == "expired":
            raise subprocess.CalledProcessError(1, arguments, stderr="artifact expired")
        destination = Path(arguments[-1]) / "history.sqlite"
        if state["fault"] != "missing":
            destination.write_bytes(
                b"corrupt"
                if state["fault"] == "corrupt"
                else state["snapshots"].get(arguments[3], snapshot.read_bytes())
            )
        return SimpleNamespace(stdout="")

    monkeypatch.setattr(subprocess, "run", run)
    return state, source


def test_restore_and_second_refresh_retain_observations(tmp_path, remote):
    _, source = remote
    directory = tmp_path / "data"
    assert restore_history(directory) == 1
    result = publish(directory / "history.sqlite", tmp_path / "next.json", source)
    assert result["history_summary"] == dict(previous_observations=1, total_observations=2)
    with sqlite3.connect(directory / "history.sqlite") as connection:
        assert connection.execute("SELECT count(*) FROM listing_history").fetchone()[0] == 2


def test_new_fetch_history_takes_priority_over_legacy_pages(tmp_path, remote):
    state, _ = remote
    state["fetch_runs"] = [{"databaseId": 21}]
    state["workflow"] = "Fetch data"
    assert restore_history(tmp_path / "data") == 1
    assert any("databaseId,name" in call for call in state["calls"])
    state["workflow"] = "Publish site"
    with pytest.raises(ValueError, match="successful main fetch"):
        restore_history(tmp_path / "other", "22")


@pytest.mark.parametrize("fault", ["expired", "missing", "corrupt"])
def test_missing_expired_corrupt_history_fails_closed_and_can_recover(tmp_path, remote, fault):
    state, _ = remote
    state["fault"] = fault
    directory = tmp_path / "data"
    with pytest.raises(RuntimeError):
        restore_history(directory)
    assert not (directory / "history.sqlite").exists()
    state["fault"] = None
    assert restore_history(directory, "15") == 1
    before = (directory / "history.sqlite").read_bytes()
    with pytest.raises(RuntimeError, match="overwrite"):
        restore_history(directory, "15")
    assert (directory / "history.sqlite").read_bytes() == before


def test_first_run_and_recovery_identity(tmp_path, remote):
    state, _ = remote
    state["runs"] = []
    assert restore_history(tmp_path / "data") == 0
    assert not (tmp_path / "data").exists()
    state["branch"] = "feature"
    with pytest.raises(ValueError, match="main"):
        restore_history(tmp_path / "data", "15")
    with pytest.raises(ValueError, match="integer"):
        restore_history(tmp_path / "data", "--repo=elsewhere")


def test_renamed_workflow_legacy_repair_merges_once_without_duplicate_observations(
    tmp_path, remote
):
    state, source = remote
    state["fetch_runs"] = [{"databaseId": 21}]
    state["workflow"] = "Fetch data"
    snapshot = tmp_path / "snapshot.sqlite"
    primary = snapshot.read_bytes()
    publish(snapshot, tmp_path / "legacy.json", source)
    state["snapshots"] = {"21": primary, "12": snapshot.read_bytes()}
    assert restore_history(tmp_path / "repaired") == 2
    with sqlite3.connect(tmp_path / "repaired/history.sqlite") as connection:
        assert connection.execute("SELECT source_run FROM history_migrations").fetchone() == ("12",)
    state["snapshots"]["21"] = (tmp_path / "repaired/history.sqlite").read_bytes()
    state["calls"] = []
    assert restore_history(tmp_path / "again") == 2
    assert not any("pages.yml" in call for call in state["calls"])


def test_failed_legacy_repair_preserves_atomic_restore_boundary(tmp_path, remote):
    state, _ = remote
    state["fetch_runs"] = [{"databaseId": 21}]
    state["workflow"] = "Fetch data"
    state["snapshots"]["12"] = b"corrupt legacy artifact"
    with pytest.raises(RuntimeError, match="corrupt or incompatible"):
        restore_history(tmp_path / "data")
    assert not (tmp_path / "data/history.sqlite").exists()


def test_pages_gate_excludes_database_private_backups_and_credentials(tmp_path):
    directory = tmp_path / "dist"
    publish(tmp_path / "history.sqlite", directory / "data/opportunities.json")
    (directory / "index.html").write_text("<main>Public dashboard</main>")
    verify_pages(directory)
    for filename in ["history.sqlite", "ledger.json", ".env", "cookies.json", "credentials.json"]:
        path = directory / filename
        path.write_text("must not deploy")
        with pytest.raises(ValueError, match="Unexpected Pages asset"):
            verify_pages(directory)
        path.unlink()
    dataset = json.loads((directory / "data/opportunities.json").read_text())
    dataset["private_bankroll"] = 30000
    (directory / "data/opportunities.json").write_text(json.dumps(dataset))
    with pytest.raises(ValueError, match="public data fields"):
        verify_pages(directory)


def test_invalid_artifact_payload_fails_without_exposing_its_contents(tmp_path, remote):
    with sqlite3.connect(tmp_path / "snapshot.sqlite") as connection:
        connection.execute(
            "UPDATE listing_history SET payload=?",
            (json.dumps({"cookies": "private-artifact-marker"}),),
        )
    with pytest.raises(RuntimeError, match="corrupt or incompatible") as failure:
        restore_history(tmp_path / "data")
    assert failure.value.__suppress_context__
    assert "private-artifact-marker" not in str(failure.value)
    assert not (tmp_path / "data/history.sqlite").exists()
