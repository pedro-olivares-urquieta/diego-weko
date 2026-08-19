"""Load and index the motorcycle parts catalog."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA_PATH = Path(__file__).resolve().parent / "data" / "catalog.json"

SLOT_IDS = (
    "chasis",
    "motor",
    "tanque",
    "asiento",
    "ruedas",
    "frenos",
    "escape",
    "carenado",
    "manillar",
    "faros",
)


class CatalogError(ValueError):
    pass


@lru_cache(maxsize=1)
def load_catalog() -> dict[str, Any]:
    with DATA_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def slot_ids() -> tuple[str, ...]:
    catalog = load_catalog()
    return tuple(slot["id"] for slot in catalog["slots"])


def find_part(slot: str, part_id: str) -> dict[str, Any]:
    catalog = load_catalog()
    parts = catalog["parts"].get(slot)
    if not parts:
        raise CatalogError(f"Slot desconocido: {slot}")
    for part in parts:
        if part["id"] == part_id:
            return part
    raise CatalogError(f"Pieza no encontrada: {slot}/{part_id}")


def find_paint(paint_id: str) -> dict[str, Any]:
    catalog = load_catalog()
    for paint in catalog["paints"]:
        if paint["id"] == paint_id:
            return paint
    raise CatalogError(f"Pintura no encontrada: {paint_id}")


def resolve_build(payload: dict[str, Any]) -> dict[str, Any]:
    """Validate a build and return resolved parts, paint and errors."""
    catalog = load_catalog()
    errors: list[str] = []
    paint_id = payload.get("paint") or catalog["defaultBuild"]["paint"]
    try:
        paint = find_paint(paint_id)
    except CatalogError as exc:
        errors.append(str(exc))
        paint = find_paint(catalog["defaultBuild"]["paint"])

    raw_parts = payload.get("parts") or {}
    resolved: dict[str, dict[str, Any]] = {}
    for slot in slot_ids():
        part_id = raw_parts.get(slot)
        if not part_id:
            errors.append(f"Falta la pieza del slot {slot}")
            continue
        try:
            resolved[slot] = find_part(slot, part_id)
        except CatalogError as exc:
            errors.append(str(exc))

    return {
        "ok": not errors,
        "errors": errors,
        "paint": paint,
        "parts": resolved,
        "raw": {
            "paint": paint["id"],
            "parts": {slot: part["id"] for slot, part in resolved.items()},
        },
    }
