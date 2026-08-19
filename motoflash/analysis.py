"""Physics-inspired motorcycle build analysis."""

from __future__ import annotations

from collections import Counter
from typing import Any

from .catalog import CatalogError, load_catalog, resolve_build

FAMILY_SLOTS = ("chasis", "tanque", "asiento", "ruedas", "escape", "carenado", "manillar", "faros")


def _clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


def _round(value: float, digits: int = 1) -> float:
    return round(float(value), digits)


def _stat(part: dict[str, Any], key: str, default: float = 0.0) -> float:
    stats = part.get("stats") or {}
    return float(stats.get(key, default))


def _family(part: dict[str, Any]) -> str | None:
    tags = part.get("tags") or []
    for tag in ("sport", "naked", "cafe", "adventure", "cruiser", "scrambler", "street", "pista", "viaje"):
        if tag in tags:
            return tag
    return tags[0] if tags else None


def _drag(parts: dict[str, dict[str, Any]], analysis_cfg: dict[str, Any]) -> float:
    fairing = parts["carenado"]["draw"]
    bars = parts["manillar"]["draw"]
    drag = float(analysis_cfg["dragByFairing"].get(fairing, 0.55))
    drag += float(analysis_cfg["barDrag"].get(bars, 0.03))
    if parts["chasis"]["draw"] == "cruiser":
        drag += 0.04
    if parts["chasis"]["draw"] == "adventure":
        drag += 0.02
    return drag


def _compatibility(parts: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    flags: list[dict[str, Any]] = []
    chasis = parts["chasis"]["draw"]
    motor = parts["motor"]["draw"]
    fairing = parts["carenado"]["draw"]
    bars = parts["manillar"]["draw"]
    wheels = parts["ruedas"]["draw"]
    hp = _stat(parts["motor"], "hp") + _stat(parts["escape"], "hp")
    brake = _stat(parts["frenos"], "brake")
    grip = _stat(parts["ruedas"], "grip")

    def flag(level: str, delta: int, text: str) -> None:
        flags.append({"level": level, "delta": delta, "text": text})

    if fairing == "full" and chasis in {"cruiser", "scrambler"}:
        flag("warn", -18, "Un carenado integral no encaja con este chasis: el anclaje y el flujo de aire quedan forzados.")
    if fairing == "full" and bars in {"ape", "high", "taper"}:
        flag("warn", -16, "El manillar alto choca con el carenado. En la calle vas a golpear la cúpula en cada curva lenta.")
    if fairing == "beak" and chasis == "beam":
        flag("warn", -10, "El pico adventure sobre un twin-spar de pista queda alto y mueve el centro de presión.")
    if bars == "clipon" and chasis == "cruiser":
        flag("warn", -14, "Clip-ons en un softail: la geometría pide una postura erguida, no de ataque.")
    if bars == "ape" and chasis in {"beam", "sport"}:
        flag("warn", -12, "Ape hangers sobre un chasis de pista arruinan la palanca y el peso sobre el tren delantero.")
    if wheels in {"spoked21", "fat16"} and chasis == "beam":
        flag("warn", -11, "Ese juego de ruedas no respeta las cotas del twin-spar: cambias trail y masas no suspendidas de golpe.")
    if wheels == "forged" and chasis == "cruiser":
        flag("note", -4, "Llantas de pista en un cruiser: ligeras, sí, pero el perfil bajo pelea con la geometría larga.")
    if hp >= 150 and brake < 80:
        flag("warn", -12, "Hay más motor que freno. Un 150+ cv pide pinzas radiales o, como mínimo, un ABS de verdad.")
    if hp >= 150 and grip < 80:
        flag("warn", -10, "La goma no acompaña a la potencia. En salida de curva el tren trasero va a patinar antes de traccionar.")
    if motor == "i4" and chasis == "cruiser":
        flag("warn", -8, "Un 4 en línea es un millón de rpm sobre un chasis pensado para par a bajo.")
    if motor == "single" and fairing == "full":
        flag("note", -6, "Carenado de superbike con un thumper: mucho plástico para 62 cv.")
    if parts["tanque"]["draw"] == "adventure" and chasis in {"beam", "loop"}:
        flag("note", -5, "30 litros sobre un chasis corto suben el CG y cambian el feeling en cambios de dirección.")

    families = [_family(parts[slot]) for slot in FAMILY_SLOTS if _family(parts[slot])]
    counts = Counter(families)
    if counts:
        top, n = counts.most_common(1)[0]
        if n >= 6:
            flag("good", 10, f"Combinación coherente de familia {top}: las piezas se hablan entre sí.")
        elif n >= 4:
            flag("good", 5, f"Hay una línea clara ({top}), con algún toque personal.")
        elif n <= 2:
            flag("note", -4, "Es un frankenbike: cada pieza tira para su lado. Puede funcionar, pero el conjunto no canta.")

    if chasis == "loop" and parts["asiento"]["draw"] == "hump" and parts["escape"]["draw"] == "megaphone":
        flag("good", 8, "Café de libro: loop, hump y megáfono. Eso ya es una silueta, no un inventario.")
    if chasis == "beam" and fairing == "full" and bars == "clipon":
        flag("good", 8, "Paquete de pista bien cerrado: viga, integral y clip-ons.")
    if chasis == "adventure" and parts["tanque"]["draw"] == "adventure" and wheels == "spoked21":
        flag("good", 7, "Autonomía, radio 21\" y cuna alta: lista para comerte un continente.")

    return flags


def _classify(parts: dict[str, dict[str, Any]], scores: dict[str, float], totals: dict[str, Any]) -> dict[str, Any]:
    tags = []
    for part in parts.values():
        tags.extend(part.get("tags") or [])
    count = Counter(tags)
    fairing = parts["carenado"]["draw"]
    chasis = parts["chasis"]["draw"]
    hp = totals["hp"]

    if fairing == "full" and hp >= 150:
        name = "Superbike de calle"
    elif chasis == "cruiser" or count.get("cruiser", 0) >= 4:
        name = "Cruiser de distancia"
    elif chasis == "adventure" or count.get("adventure", 0) >= 4:
        name = "Trail de viaje"
    elif count.get("cafe", 0) >= 4:
        name = "Café racer"
    elif count.get("scrambler", 0) >= 4:
        name = "Scrambler mixto"
    elif fairing in {"none", "flyscreen", "half"} and hp >= 110:
        name = "Streetfighter"
    elif hp < 80:
        name = "Lightweight de carácter"
    else:
        name = "Naked de uso real"

    uses: list[str] = []
    if scores["velocidad"] >= 75 and scores["aceleracion"] >= 75:
        uses.append("Pista / tramos rápidos")
    if scores["manejo"] >= 70:
        uses.append("Puerto de montaña")
    if scores["confort"] >= 70 and scores["autonomia"] >= 60:
        uses.append("Viaje largo")
    if scores["confort"] >= 55 and totals["weight"] <= 210:
        uses.append("Ciudad")
    if parts["ruedas"]["draw"] in {"spoked21", "spoked19"}:
        uses.append("Tierra ligera")
    if not uses:
        uses.append("Asfalto diario")

    return {"className": name, "uses": uses, "families": dict(count)}


def _narrative(parts: dict[str, dict[str, Any]], totals: dict[str, Any], scores: dict[str, float], klass: dict[str, Any], flags: list[dict[str, Any]]) -> str:
    motor = parts["motor"]
    chasis = parts["chasis"]
    warnings = [f["text"] for f in flags if f["level"] == "warn"]
    goods = [f["text"] for f in flags if f["level"] == "good"]

    bits = [
        f"Esto es una {klass['className'].lower()} con el {motor['name']} ({int(totals['hp'])} cv / {int(totals['nm'])} Nm) "
        f"sobre el chasis {chasis['name']}.",
        f"El conjunto pesa {totals['weight']} kg en seco y mueve {totals['powerToWeight']} cv/tonelada. "
        f"0-100 estimado en {totals['accel0100']} s, velocidad punta {totals['topSpeed']} km/h.",
        f"Depósito de {totals['tank']} L y consumo medio {totals['consumo']} L/100 km → autonomía de {totals['range']} km.",
    ]
    if goods:
        bits.append(goods[0])
    if warnings:
        bits.append(warnings[0])
    else:
        bits.append("No hay choques graves de geometría: puedes seguir cambiando piezas para afinar el feeling.")
    bits.append("Uso recomendado: " + ", ".join(klass["uses"]) + ".")
    return " ".join(bits)


def analyze_build(payload: dict[str, Any]) -> dict[str, Any]:
    catalog = load_catalog()
    resolved = resolve_build(payload)
    if not resolved["ok"]:
        return {
            "ok": False,
            "errors": resolved["errors"],
            "totals": {},
            "scores": {},
            "flags": [],
            "klass": {},
            "narrative": "Faltan piezas para analizar este garage.",
        }

    parts: dict[str, dict[str, Any]] = resolved["parts"]
    cfg = catalog["analysis"]
    geometry = parts["chasis"]["geometry"]

    hp = _stat(parts["motor"], "hp") + _stat(parts["escape"], "hp")
    nm = _stat(parts["motor"], "nm")
    cc = _stat(parts["motor"], "cc")
    tank = _stat(parts["tanque"], "liters")
    # Frame kits omit harness, battery, fluids and fasteners; add a constant curb remainder.
    systems_weight = 34.0
    weight = sum(float(p.get("weight") or 0) for p in parts.values()) + systems_weight
    price = sum(float(p.get("price") or 0) for p in parts.values())

    drag = _drag(parts, cfg)
    power_drag = hp / max(drag, 0.18)
    top_speed = min(312.0, 36.4 * (power_drag**0.334))
    accel = cfg["accelCoefficient"] * (weight / max(hp, 1.0)) * (1.0 + max(0.0, drag - 0.35) * 0.35)
    accel = max(2.6, accel)

    consumo = _stat(parts["motor"], "consumo") * (1.0 + (weight - 185.0) / 900.0) * (0.82 + drag * 0.45)
    range_km = (tank / max(consumo, 0.8)) * 100.0
    ptw = (hp / max(weight, 1.0)) * 1000.0

    velocidad = _clamp((top_speed - 140.0) / 1.7)
    aceleracion = _clamp(100.0 - (accel - 2.6) * 14.5)
    manejo = _clamp(
        geometry["stiffness"] * 0.34
        + _stat(parts["ruedas"], "handling") * 0.22
        + _stat(parts["manillar"], "handling") * 0.16
        + _stat(parts["chasis"], "handling") * 0.12
        + _stat(parts["frenos"], "handling") * 0.04
        - (weight - 180.0) * 0.12
        - max(0.0, geometry["cg"] - 52) * 0.35
        - max(0.0, geometry["rakeDeg"] - 25.0) * 1.6
    )
    confort = _clamp(
        _stat(parts["asiento"], "comfort") * 0.34
        + _stat(parts["manillar"], "comfort") * 0.22
        + _stat(parts["chasis"], "comfort") * 0.16
        + _stat(parts["motor"], "smooth") * 0.14
        + _stat(parts["carenado"], "comfort") * 0.10
        + _stat(parts["ruedas"], "comfort") * 0.08
        - _stat(parts["motor"], "vibes") * 0.12
        - _stat(parts["escape"], "noise") * 0.04
    )
    autonomia = _clamp((range_km - 80.0) / 3.4)
    estilo = _clamp(
        sum(_stat(p, "style") for p in parts.values()) / max(len(parts), 1) * 0.92
        + (8.0 if resolved["paint"]["id"] in {"cafe-two", "racing-red", "ktm-orange"} else 3.0)
    )
    frenada = _clamp(
        _stat(parts["frenos"], "brake") * 0.72
        + _stat(parts["ruedas"], "grip") * 0.22
        + _stat(parts["frenos"], "feel") * 0.06
        - max(0.0, hp - 90.0) * 0.04
    )

    flags = _compatibility(parts)
    armonia = _clamp(72.0 + sum(f["delta"] for f in flags) + (4 if estilo >= 80 else 0))

    scores = {
        "velocidad": _round(velocidad),
        "aceleracion": _round(aceleracion),
        "manejo": _round(manejo),
        "confort": _round(confort),
        "autonomia": _round(autonomia),
        "estilo": _round(estilo),
        "frenada": _round(frenada),
        "armonia": _round(armonia),
    }

    totals = {
        "hp": _round(hp),
        "nm": _round(nm),
        "cc": int(cc),
        "cylinders": int(_stat(parts["motor"], "cylinders")),
        "weight": _round(weight),
        "price": int(price),
        "tank": _round(tank),
        "consumo": _round(consumo, 2),
        "range": int(range_km),
        "topSpeed": int(top_speed),
        "accel0100": _round(accel, 2),
        "powerToWeight": int(ptw),
        "drag": _round(drag, 3),
        "wheelbaseMm": int(geometry["wheelbaseMm"]),
        "seatMm": int(geometry["seatMm"]),
        "rakeDeg": geometry["rakeDeg"],
        "trail": int(geometry["trail"]),
    }

    klass = _classify(parts, scores, totals)
    radar = [
        {"id": "velocidad", "label": "Velocidad", "value": scores["velocidad"]},
        {"id": "aceleracion", "label": "Aceleración", "value": scores["aceleracion"]},
        {"id": "manejo", "label": "Manejo", "value": scores["manejo"]},
        {"id": "frenada", "label": "Frenada", "value": scores["frenada"]},
        {"id": "confort", "label": "Confort", "value": scores["confort"]},
        {"id": "autonomia", "label": "Autonomía", "value": scores["autonomia"]},
        {"id": "estilo", "label": "Estilo", "value": scores["estilo"]},
        {"id": "armonia", "label": "Armonía", "value": scores["armonia"]},
    ]

    return {
        "ok": True,
        "errors": [],
        "paint": resolved["paint"],
        "build": resolved["raw"],
        "parts": {
            slot: {
                "id": part["id"],
                "name": part["name"],
                "subtitle": part["subtitle"],
                "draw": part["draw"],
                "tags": part.get("tags") or [],
                "weight": part.get("weight"),
                "price": part.get("price"),
            }
            for slot, part in parts.items()
        },
        "totals": totals,
        "scores": scores,
        "radar": radar,
        "flags": flags,
        "klass": klass,
        "narrative": _narrative(parts, totals, scores, klass, flags),
    }


def random_build(seed: int | None = None) -> dict[str, Any]:
    import random

    rng = random.Random(seed)
    catalog = load_catalog()
    parts = {slot: rng.choice(items)["id"] for slot, items in catalog["parts"].items()}
    paint = rng.choice(catalog["paints"])["id"]
    return {"paint": paint, "parts": parts}


def preset_build(preset_id: str) -> dict[str, Any]:
    catalog = load_catalog()
    for preset in catalog["presets"]:
        if preset["id"] == preset_id:
            return {"paint": preset["paint"], "parts": dict(preset["parts"]), "preset": preset}
    raise CatalogError(f"Preset no encontrado: {preset_id}")
