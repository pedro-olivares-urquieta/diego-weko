import pytest

from motoflash.analysis import analyze_build, preset_build, random_build
from motoflash.catalog import load_catalog, resolve_build, slot_ids


REQUIRED_PART_KEYS = {"id", "name", "subtitle", "origin", "year", "price", "weight", "draw", "tags", "stats"}


@pytest.fixture(scope="module")
def catalog():
    return load_catalog()


def test_catalog_slots_match_parts(catalog):
    assert slot_ids() == tuple(s["id"] for s in catalog["slots"])
    assert set(catalog["parts"]) == set(slot_ids())


def test_catalog_unique_ids_and_fields(catalog):
    seen = set()
    for slot, parts in catalog["parts"].items():
        assert len(parts) >= 4, slot
        for part in parts:
            missing = REQUIRED_PART_KEYS - set(part)
            assert not missing, f"{slot}/{part.get('id')}: {missing}"
            key = (slot, part["id"])
            assert key not in seen
            seen.add(key)
    paint_ids = [p["id"] for p in catalog["paints"]]
    assert len(paint_ids) == len(set(paint_ids))
    assert len(paint_ids) >= 8


def test_presets_resolve(catalog):
    for preset in catalog["presets"]:
        resolved = resolve_build(preset)
        assert resolved["ok"], resolved["errors"]


def test_default_build_scores(catalog):
    result = analyze_build(catalog["defaultBuild"])
    assert result["ok"]
    assert 40 <= result["totals"]["weight"] <= 320
    assert result["totals"]["hp"] > 50
    assert result["totals"]["topSpeed"] > 140
    for key, value in result["scores"].items():
        assert 0 <= value <= 100, key


def test_sport_is_faster_than_thumper_cafe():
    pista = analyze_build(preset_build("pista"))
    cafe = analyze_build(preset_build("cafe"))
    assert pista["totals"]["topSpeed"] > cafe["totals"]["topSpeed"]
    assert pista["totals"]["hp"] > cafe["totals"]["hp"]
    assert pista["scores"]["velocidad"] > cafe["scores"]["velocidad"]
    assert pista["scores"]["aceleracion"] > cafe["scores"]["aceleracion"]
    assert cafe["totals"]["accel0100"] > pista["totals"]["accel0100"]


def test_adventure_has_more_range_than_cafe():
    africa = analyze_build(preset_build("africa"))
    cafe = analyze_build(preset_build("cafe"))
    assert africa["totals"]["tank"] > cafe["totals"]["tank"]
    assert africa["totals"]["range"] > cafe["totals"]["range"]
    assert africa["scores"]["autonomia"] > cafe["scores"]["autonomia"]
    assert africa["totals"]["seatMm"] > cafe["totals"]["seatMm"]


def test_incompatible_combo_lowers_harmony(catalog):
    coherent = analyze_build(preset_build("pista"))
    clash = {
        "paint": "onyx",
        "parts": {
            **catalog["defaultBuild"]["parts"],
            "chasis": "cruiser-softail",
            "carenado": "full",
            "manillar": "ape",
            "motor": "i4-998",
            "frenos": "cruiser-combo",
            "ruedas": "spoked-21",
        },
    }
    broken = analyze_build(clash)
    assert broken["ok"]
    assert any(f["level"] == "warn" for f in broken["flags"])
    assert broken["scores"]["armonia"] < coherent["scores"]["armonia"]


def test_random_builds_are_valid():
    for seed in range(12):
        result = analyze_build(random_build(seed))
        assert result["ok"], result["errors"]
        assert result["totals"]["cc"] >= 400


def test_missing_part_is_not_ok():
    result = analyze_build({"paint": "onyx", "parts": {"chasis": "street-trellis"}})
    assert result["ok"] is False
    assert result["errors"]
