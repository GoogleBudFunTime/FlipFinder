import json
import sqlite3

import pytest
from flipfinder.models import Listing
from flipfinder.pipeline import publish
from pydantic import ValidationError


@pytest.mark.parametrize("price", [-1, 1.5, True, 9_007_199_254_740_992])
def test_rejects_invalid_or_non_interoperable_money(price):
    with pytest.raises(ValidationError):
        Listing(
            id="1",
            marketplace="trademe",
            title="Camera",
            url="https://www.trademe.co.nz/a/marketplace/listing/1",
            price_cents=price,
        )


def test_empty_publication_never_claims_a_live_scan(tmp_path):
    output = tmp_path / "opportunities.json"
    result = publish(tmp_path / "history.sqlite", output)
    assert result["last_scan_completed_at"] is None
    assert result["source_status"] == "not_configured"
    assert json.loads(output.read_text()) == result


def test_import_persists_history_and_unknown_delivery(tmp_path):
    source = tmp_path / "input.json"
    source.write_text(
        json.dumps(
            [
                {
                    "id": "camera-1",
                    "marketplace": "trademe",
                    "title": "Camera",
                    "url": "https://www.trademe.co.nz/a/marketplace/listing/1",
                    "price_cents": 5000,
                }
            ]
        )
    )
    database = tmp_path / "history.sqlite"
    result = publish(database, tmp_path / "out.json", source)
    assert result["listings"][0]["delivery_cents"] is None
    assert result["source_status"] == "imported"
    publish(database, tmp_path / "out.json", source)
    with sqlite3.connect(database) as connection:
        assert connection.execute("SELECT count(*) FROM listing_history").fetchone()[0] == 2


def test_bad_import_leaves_previous_publication_untouched(tmp_path):
    output = tmp_path / "out.json"
    output.write_text("previous")
    source = tmp_path / "bad.json"
    source.write_text('[{"private_bankroll": 300}]')
    with pytest.raises(ValidationError):
        publish(tmp_path / "history.sqlite", output, source)
    assert output.read_text() == "previous"
    assert not (tmp_path / "history.sqlite").exists()


@pytest.mark.parametrize(
    "url", ["https://evil.example/item/1", "javascript:alert(1)", "https://www.facebook.com/login"]
)
def test_rejects_non_marketplace_links(url):
    with pytest.raises(ValueError):
        Listing.marketplace_url(url)
