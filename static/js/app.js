(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const state = {
    catalog: null,
    build: null,
    analysis: null,
    slot: "chasis",
    box: 0,
    boxes: [null, null, null],
    lights: false,
    t: 0,
    spinning: false,
  };

  const bikeCanvas = $("bike");
  const radarCanvas = $("radar");
  const bikeCtx = bikeCanvas.getContext("2d");
  const radarCtx = radarCanvas.getContext("2d");

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function toast(msg) {
    const el = $("toast");
    el.hidden = false;
    el.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      el.hidden = true;
    }, 1800);
  }

  function encodeHash(build) {
    const bits = [`paint=${build.paint}`];
    Object.keys(build.parts).forEach((slot) => bits.push(`${slot}=${build.parts[slot]}`));
    return `#${bits.join("&")}`;
  }

  function decodeHash() {
    if (!location.hash || location.hash.length < 4) return null;
    const params = new URLSearchParams(location.hash.slice(1));
    const paint = params.get("paint");
    const parts = {};
    state.catalog.slots.forEach((slot) => {
      const value = params.get(slot.id);
      if (value) parts[slot.id] = value;
    });
    if (!paint || Object.keys(parts).length < state.catalog.slots.length) return null;
    return { paint, parts };
  }

  function part(slot, id) {
    return state.catalog.parts[slot].find((item) => item.id === id);
  }

  function currentParts() {
    return state.catalog.parts[state.slot];
  }

  function renderSlots() {
    $("slots").innerHTML = state.catalog.slots
      .map((slot) => {
        const selected = part(slot.id, state.build.parts[slot.id]);
        const active = slot.id === state.slot ? "active" : "";
        return `<button type="button" class="slot ${active}" data-slot="${slot.id}">
          <span class="ico">${slot.name.slice(0, 2)}</span>
          <span><b>${slot.name}</b><small>${selected.name}</small></span>
        </button>`;
      })
      .join("");
  }

  function renderCarousel() {
    const items = currentParts();
    const selectedId = state.build.parts[state.slot];
    const selected = part(state.slot, selectedId);
    const slotMeta = state.catalog.slots.find((s) => s.id === state.slot);
    $("dock-slot").textContent = slotMeta.name;
    $("dock-name").textContent = selected.name;
    $("carousel").innerHTML = items
      .map((item) => {
        const active = item.id === selectedId ? "active" : "";
        return `<button type="button" class="card ${active}" data-part="${item.id}">
          <b>${item.name}</b>
          <small>${item.subtitle}</small>
          <div class="meta"><span>${item.origin} · ${item.year}</span><span>$${item.price}</span></div>
        </button>`;
      })
      .join("");
  }

  function renderPaints() {
    $("paints").innerHTML = state.catalog.paints
      .map((paint) => {
        const active = paint.id === state.build.paint ? "active" : "";
        return `<button type="button" class="swatch ${active}" data-paint="${paint.id}" title="${paint.name}"
          style="background: linear-gradient(135deg, ${paint.primary}, ${paint.secondary})"></button>`;
      })
      .join("");
  }

  function renderPresets() {
    $("presets").innerHTML = state.catalog.presets
      .map((preset) => `<button type="button" class="preset" data-preset="${preset.id}" title="${preset.blurb}">${preset.name}</button>`)
      .join("");
  }

  function renderBoxes() {
    $("boxes").innerHTML = [0, 1, 2]
      .map((i) => {
        const saved = state.boxes[i];
        const label = saved ? saved.label : "vacío";
        const active = state.box === i ? "active" : "";
        return `<button type="button" class="box ${active}" data-box="${i}"><strong>BOX ${i + 1}</strong><span>${label}</span></button>`;
      })
      .join("");
  }

  function renderAnalysis() {
    const a = state.analysis;
    if (!a || !a.ok) return;
    $("class-badge").textContent = a.klass.className;
    $("class-title").textContent = a.klass.className;
    $("class-uses").textContent = (a.klass.uses || []).join(" · ");
    $("narrative").textContent = a.narrative;
    $("combo-hint").textContent = `${a.totals.hp} cv · ${a.totals.weight} kg · ${a.totals.topSpeed} km/h`;

    $("bars").innerHTML = a.radar
      .map(
        (item) => `<li><span>${item.label}</span><div class="bar"><span style="width:${item.value}%"></span></div><b>${item.value}</b></li>`
      )
      .join("");

    const s = a.totals;
    const rows = [
      ["Potencia", `${s.hp} cv / ${s.nm} Nm`],
      ["Cilindrada", `${s.cc} cc · ${s.cylinders} cil.`],
      ["Peso seco", `${s.weight} kg`],
      ["cv/tonelada", `${s.powerToWeight}`],
      ["0-100", `${s.accel0100} s`],
      ["V-max", `${s.topSpeed} km/h`],
      ["Depósito", `${s.tank} L`],
      ["Autonomía", `${s.range} km`],
      ["Consumo", `${s.consumo} L/100`],
      ["Batalla", `${s.wheelbaseMm} mm`],
      ["Asiento", `${s.seatMm} mm`],
      ["Precio piezas", `$${s.price.toLocaleString("en-US")}`],
    ];
    $("specs").innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    $("flags").innerHTML = (a.flags || [])
      .map((flag) => `<li class="${flag.level}">${flag.text}</li>`)
      .join("");
    MotoFlashDraw.drawRadar(radarCtx, a.radar);
  }

  function paintBike() {
    if (!state.catalog || !state.build) return;
    MotoFlashDraw.drawBike(bikeCtx, state.catalog, state.build, { t: state.t, lights: state.lights });
  }

  async function analyze() {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.build),
    });
    state.analysis = await res.json();
    if (state.analysis.ok) {
      const klass = state.analysis.klass.className;
      state.boxes[state.box] = { build: clone(state.build), label: klass };
      localStorage.setItem("motoflash.boxes", JSON.stringify(state.boxes));
    }
    history.replaceState(null, "", encodeHash(state.build));
    renderSlots();
    renderCarousel();
    renderPaints();
    renderBoxes();
    renderAnalysis();
    paintBike();
  }

  function setPart(partId) {
    state.build.parts[state.slot] = partId;
    analyze();
  }

  function cycle(dir) {
    const items = currentParts();
    const idx = items.findIndex((item) => item.id === state.build.parts[state.slot]);
    const next = items[(idx + dir + items.length) % items.length];
    setPart(next.id);
  }

  async function applyBuild(build) {
    state.build = clone(build);
    await analyze();
  }

  async function loadPreset(id) {
    const res = await fetch(`/api/presets/${id}`);
    const data = await res.json();
    if (!data.ok) return;
    document.querySelectorAll(".preset").forEach((el) => {
      el.classList.toggle("active", el.dataset.preset === id);
    });
    await applyBuild(data.build);
  }

  async function roulette() {
    if (state.spinning) return;
    state.spinning = true;
    $("btn-random").disabled = true;
    const slots = state.catalog.slots.map((s) => s.id);
    for (let i = 0; i < 16; i += 1) {
      slots.forEach((slot) => {
        const pool = state.catalog.parts[slot];
        state.build.parts[slot] = pool[Math.floor(Math.random() * pool.length)].id;
      });
      state.build.paint = state.catalog.paints[Math.floor(Math.random() * state.catalog.paints.length)].id;
      paintBike();
      renderSlots();
      await new Promise((resolve) => setTimeout(resolve, 45 + i * 8));
    }
    const res = await fetch("/api/random", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    await applyBuild(data.build);
    state.spinning = false;
    $("btn-random").disabled = false;
    toast(data.klass.className);
  }

  function share() {
    const url = `${location.origin}${location.pathname}${encodeHash(state.build)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => toast("Link de la combo copiado"));
    } else {
      toast(url);
    }
  }

  function bind() {
    $("slots").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-slot]");
      if (!btn) return;
      state.slot = btn.dataset.slot;
      renderSlots();
      renderCarousel();
    });
    $("carousel").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-part]");
      if (!btn) return;
      setPart(btn.dataset.part);
    });
    $("paints").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-paint]");
      if (!btn) return;
      state.build.paint = btn.dataset.paint;
      analyze();
    });
    $("presets").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-preset]");
      if (!btn) return;
      loadPreset(btn.dataset.preset);
    });
    $("boxes").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-box]");
      if (!btn) return;
      const idx = Number(btn.dataset.box);
      state.box = idx;
      if (state.boxes[idx] && state.boxes[idx].build) {
        applyBuild(state.boxes[idx].build);
      } else {
        renderBoxes();
      }
    });
    $("btn-prev").addEventListener("click", () => cycle(-1));
    $("btn-next").addEventListener("click", () => cycle(1));
    $("btn-random").addEventListener("click", roulette);
    $("btn-share").addEventListener("click", share);
    $("btn-lights").addEventListener("click", () => {
      state.lights = !state.lights;
      $("btn-lights").setAttribute("aria-pressed", String(state.lights));
      paintBike();
    });
    window.addEventListener("resize", () => {
      paintBike();
      if (state.analysis && state.analysis.radar) MotoFlashDraw.drawRadar(radarCtx, state.analysis.radar);
    });
    window.addEventListener("keydown", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("input, textarea")) return;
      if (ev.key === "ArrowLeft") cycle(-1);
      if (ev.key === "ArrowRight") cycle(1);
      if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
        const slots = state.catalog.slots;
        const idx = slots.findIndex((s) => s.id === state.slot);
        const dir = ev.key === "ArrowDown" ? 1 : -1;
        state.slot = slots[(idx + dir + slots.length) % slots.length].id;
        renderSlots();
        renderCarousel();
        ev.preventDefault();
      }
      if (ev.key === "r" || ev.key === "R") roulette();
      if (ev.key === "l" || ev.key === "L") $("btn-lights").click();
    });
  }

  function tick(now) {
    state.t = now / 1000;
    paintBike();
    requestAnimationFrame(tick);
  }

  async function boot() {
    const res = await fetch("/api/catalog");
    state.catalog = await res.json();
    try {
      state.boxes = JSON.parse(localStorage.getItem("motoflash.boxes") || "null") || [null, null, null];
    } catch (err) {
      state.boxes = [null, null, null];
    }
    state.build = decodeHash() || clone(state.catalog.defaultBuild);
    renderPresets();
    bind();
    await analyze();
    requestAnimationFrame(tick);
  }

  boot();
})();
