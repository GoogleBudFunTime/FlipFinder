import json
from pathlib import Path

import pytest
from flipfinder import publication
from flipfinder.pipeline import publish


@pytest.mark.parametrize(
    "fault", [None, "branch", "workflow", "failed", "missing", "private", "corrupt"]
)
def test_site_uses_only_verified_fetch_artifact_and_preserves_existing_file(
    tmp_path, monkeypatch, fault
):
    dataset = publish(tmp_path / "history.sqlite", tmp_path / "original.json")
    destination = tmp_path / "site/data/opportunities.json"
    destination.parent.mkdir(parents=True)
    destination.write_text("existing deployed dataset")

    def github(*args):
        if args[:2] == ("run", "view"):
            return json.dumps(
                dict(
                    workflowName="Publish site" if fault == "workflow" else "Fetch data",
                    headBranch="other" if fault == "branch" else "main",
                    conclusion="failure" if fault == "failed" else "success",
                )
            )
        data = Path(args[-1])
        if fault != "missing":
            (data / "opportunities.json").write_text(
                "not json" if fault == "corrupt" else json.dumps(dataset)
            )
        if fault == "private":
            (data / "cookies.json").write_text("must not publish")
        return ""

    monkeypatch.setattr(publication, "github", github)
    monkeypatch.setattr(publication, "latest_fetch_run", lambda: "21")
    if fault:
        with pytest.raises((ValueError, OSError)):
            publication.restore_dataset(destination)
        assert destination.read_text() == "existing deployed dataset"
    else:
        publication.restore_dataset(destination)
        assert json.loads(destination.read_text()) == dataset


def test_site_without_a_successful_fetch_fails_closed(tmp_path, monkeypatch):
    monkeypatch.setattr(publication, "latest_fetch_run", lambda: None)
    with pytest.raises(ValueError, match="Complete Fetch data"):
        publication.restore_dataset(tmp_path / "opportunities.json")
