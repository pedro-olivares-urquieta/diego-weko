# MotoFlash

Garage para **armar, cambiar y analizar motocicletas**. Eliges piezas por slot (chasis, motor, tanque, asiento, ruedas, frenos, escape, carenado, manillar y faros), las combinas como en el menú de karts y ves al instante la silueta, la ficha técnica y si el conjunto cierra o pelea.

## Cómo correrlo

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Abre [http://127.0.0.1:5000](http://127.0.0.1:5000).

## Qué hace

- **Switch de piezas** con carrusel, flechas y presets de fábrica (pista, streetfighter, café, adventure, cruiser, scrambler).
- **Ruleta** que baraja combinaciones y las analiza.
- **Análisis realista**: potencia, peso, 0-100, V-max, consumo, autonomía, geometría (batalla, asiento, rake) y avisos de incompatibilidad (carenado integral en cruiser, clip-ons vs ape hangers, goma que no aguanta el motor, etc.).
- **Tres boxes** para guardar combos en el navegador y un link compartible en el hash de la URL.

```bash
python -m pytest
```
