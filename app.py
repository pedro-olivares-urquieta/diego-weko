"""MotoFlash — garage Flask app."""

from __future__ import annotations

from flask import Flask, jsonify, render_template, request

from motoflash.analysis import analyze_build, preset_build, random_build
from motoflash.catalog import CatalogError, load_catalog

app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "name": "MotoFlash"})


@app.get("/api/catalog")
def catalog():
    return jsonify(load_catalog())


@app.post("/api/analyze")
def analyze():
    payload = request.get_json(silent=True) or {}
    result = analyze_build(payload)
    status = 200 if result["ok"] else 400
    return jsonify(result), status


@app.get("/api/presets/<preset_id>")
def preset(preset_id: str):
    try:
        build = preset_build(preset_id)
    except CatalogError as exc:
        return jsonify({"ok": False, "errors": [str(exc)]}), 404
    result = analyze_build(build)
    result["preset"] = {
        "id": build["preset"]["id"],
        "name": build["preset"]["name"],
        "blurb": build["preset"]["blurb"],
    }
    return jsonify(result)


@app.post("/api/random")
def randomize():
    payload = request.get_json(silent=True) or {}
    seed = payload.get("seed")
    build = random_build(seed)
    result = analyze_build(build)
    result["randomized"] = True
    return jsonify(result)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
