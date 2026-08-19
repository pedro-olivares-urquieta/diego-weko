/* MotoFlash side-view renderer. Geometry comes from the selected chassis and wheels. */
(function (global) {
  "use strict";

  function shade(hex, amt) {
    const h = String(hex || "#888").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function partOf(catalog, slot, id) {
    return catalog.parts[slot].find((p) => p.id === id);
  }

  function paintOf(catalog, id) {
    return catalog.paints.find((p) => p.id === id) || catalog.paints[0];
  }

  function tube(ctx, x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function ellipseFill(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWheel(ctx, x, y, r, tireW, style, disc, t) {
    const rubber = tireW * 0.55 + 10;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(4, r * 0.18, r * 1.05, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#0a0a0c";
    ctx.lineWidth = rubber;
    ctx.beginPath();
    ctx.arc(0, 0, r - rubber * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#1a1a1e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
    ctx.stroke();

    const marks = style.indexOf("spoked") >= 0 || style === "spoked19" || style === "spoked21" ? 18 : 12;
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 2;
    for (let i = 0; i < marks; i += 1) {
      const a = (i / marks) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - rubber * 0.15, a, a + 0.12);
      ctx.stroke();
    }

    const rimR = r - rubber * 0.85;
    ctx.fillStyle = "#8d939c";
    ctx.beginPath();
    ctx.arc(0, 0, rimR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1f25";
    ctx.beginPath();
    ctx.arc(0, 0, rimR - 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c5cdd6";
    ctx.lineWidth = 2.2;
    if (style === "spoked21" || style === "spoked19" || style === "cafe18") {
      const spokes = 16;
      for (let i = 0; i < spokes; i += 1) {
        const a = (i / spokes) * Math.PI * 2 + t * 0.15;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * (rimR - 8), Math.sin(a) * (rimR - 8));
        ctx.stroke();
      }
    } else {
      const spokes = style === "forged" ? 7 : 5;
      ctx.lineWidth = style === "forged" ? 5 : 7;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#b7bec7";
      for (let i = 0; i < spokes; i += 1) {
        const a = (i / spokes) * Math.PI * 2 - 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * (rimR - 9), Math.sin(a) * (rimR - 9));
        ctx.stroke();
      }
    }

    if (disc) {
      ctx.strokeStyle = "#9aa3ad";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#2a3038";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    ellipseFill(ctx, 0, 0, 11, 11, "#2b3038");
    ellipseFill(ctx, 0, 0, 5, 5, "#d5dbe3");
    ctx.restore();
  }

  function drawCaliper(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.9);
    ctx.fillStyle = color || "#c1121f";
    ctx.fillRect(r * 0.42, -10, 22, 20);
    ctx.fillStyle = "#222";
    ctx.fillRect(r * 0.42 + 16, -7, 8, 14);
    ctx.restore();
  }

  function layout(catalog, build) {
    const chasis = partOf(catalog, "chasis", build.parts.chasis);
    const ruedas = partOf(catalog, "ruedas", build.parts.ruedas);
    const g = chasis.geometry;
    const rearR = ruedas.stats.rearR;
    const frontR = ruedas.stats.frontR;
    const ground = 478;
    const rearX = 268;
    const frontX = rearX + g.wheelbase;
    const rearY = ground - rearR;
    const frontY = ground - frontR;
    const pivotX = rearX + 102;
    const pivotY = rearY - 16;
    const rake = (g.rakeDeg * Math.PI) / 180;
    const forkLen = 198 + (frontR - 80) * 0.35 + (g.groundClearance - 42) * 0.4;
    const headX = frontX - Math.sin(rake) * forkLen;
    const headY = frontY - Math.cos(rake) * forkLen;
    const seatY = ground - g.seatHeight;
    return {
      chasis,
      ruedas,
      g,
      ground,
      rearX,
      rearY,
      frontX,
      frontY,
      rearR,
      frontR,
      rearW: ruedas.stats.rearW,
      frontW: ruedas.stats.frontW,
      pivotX,
      pivotY,
      rake,
      forkLen,
      headX,
      headY,
      seatY,
      engineX: (pivotX + headX) / 2 - 8,
      engineY: pivotY + 8,
    };
  }

  function drawFloor(ctx, w, h, L) {
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#1c212c");
    grd.addColorStop(0.62, "#12151c");
    grd.addColorStop(1, "#0a0b0f");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#151820";
    ctx.fillRect(0, L.ground + 2, w, h - L.ground);

    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, L.ground + 4);
      ctx.lineTo(x - 80, h);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 160, 40, 0.07)";
    ctx.beginPath();
    ctx.moveTo(40, L.ground + 2);
    ctx.lineTo(w - 40, L.ground + 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse((L.rearX + L.frontX) / 2, L.ground + 6, (L.frontX - L.rearX) * 0.62, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSwingarm(ctx, L, kind) {
    ctx.strokeStyle = kind === "beam" ? "#9aa3ad" : "#6b717a";
    ctx.lineWidth = kind === "cruiser" ? 10 : 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(L.rearX, L.rearY);
    ctx.lineTo(L.pivotX, L.pivotY);
    ctx.stroke();
    if (kind !== "cruiser") {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(L.rearX + 6, L.rearY - 16);
      ctx.lineTo(L.pivotX - 10, L.pivotY - 10);
      ctx.stroke();
    }
    tube(ctx, L.pivotX - 6, L.pivotY - 4, L.pivotX + 18, L.seatY + 28, 5, "#8b9098");
  }

  function drawFrame(ctx, L, kind, paint) {
    const metal = kind === "beam" ? "#b7c0ca" : "#6f7580";
    const accent = paint.secondary;
    if (kind === "trellis" || kind === "scrambler") {
      const pts = [
        [L.headX, L.headY],
        [L.engineX + 30, L.seatY + 8],
        [L.pivotX, L.pivotY],
        [L.engineX - 10, L.engineY + 36],
        [L.headX - 8, L.headY + 70],
      ];
      tube(ctx, pts[0][0], pts[0][1], pts[1][0], pts[1][1], 8, metal);
      tube(ctx, pts[1][0], pts[1][1], pts[2][0], pts[2][1], 7, metal);
      tube(ctx, pts[0][0], pts[0][1], pts[4][0], pts[4][1], 7, metal);
      tube(ctx, pts[4][0], pts[4][1], pts[3][0], pts[3][1], 6, metal);
      tube(ctx, pts[3][0], pts[3][1], pts[2][0], pts[2][1], 6, metal);
      tube(ctx, pts[4][0], pts[4][1], pts[1][0], pts[1][1], 4, shade(metal, -20));
      tube(ctx, L.pivotX, L.pivotY - 4, L.rearX + 36, L.seatY + 10, 6, metal);
    } else if (kind === "beam") {
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.moveTo(L.headX - 10, L.headY - 8);
      ctx.lineTo(L.headX + 16, L.headY + 6);
      ctx.lineTo(L.pivotX + 8, L.pivotY + 8);
      ctx.lineTo(L.pivotX - 18, L.pivotY - 16);
      ctx.lineTo(L.engineX + 20, L.seatY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(metal, -30);
      ctx.fillRect(L.headX - 8, L.headY - 12, 22, 28);
      tube(ctx, L.pivotX, L.pivotY, L.rearX + 40, L.seatY + 6, 7, metal);
    } else if (kind === "loop" || kind === "adventure") {
      ctx.strokeStyle = metal;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(L.headX, L.headY);
      ctx.quadraticCurveTo(L.engineX, L.engineY + 70, L.pivotX - 10, L.pivotY + 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(L.headX, L.headY);
      ctx.quadraticCurveTo(L.engineX + 40, L.seatY - 6, L.pivotX, L.pivotY - 8);
      ctx.stroke();
      tube(ctx, L.pivotX, L.pivotY, L.rearX + 28, L.seatY + (kind === "adventure" ? -6 : 12), 6, metal);
      if (kind === "adventure") {
        tube(ctx, L.rearX + 28, L.seatY - 6, L.rearX - 10, L.seatY + 8, 5, metal);
      }
    } else if (kind === "cruiser") {
      tube(ctx, L.headX, L.headY + 8, L.engineX + 40, L.seatY + 22, 12, accent);
      tube(ctx, L.engineX + 40, L.seatY + 22, L.rearX + 50, L.seatY + 18, 14, accent);
      tube(ctx, L.headX - 4, L.headY + 18, L.engineX - 16, L.engineY + 40, 6, metal);
    }

    ctx.fillStyle = "#2a2e34";
    ctx.save();
    ctx.translate(L.headX, L.headY);
    ctx.rotate(L.rake);
    ctx.fillRect(-8, -16, 16, 36);
    ctx.restore();
  }

  function drawEngine(ctx, L, kind, paint) {
    const x = L.engineX;
    const y = L.engineY + 6;
    ctx.fillStyle = "#1d2228";
    ctx.strokeStyle = "#8a9098";
    ctx.lineWidth = 1.5;

    function block(bx, by, bw, bh, r) {
      roundRectPath(ctx, bx, by, bw, bh, r || 6);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = "#252b32";
    block(x - 38, y - 8, 92, 52, 8);
    ctx.fillStyle = "#3a414a";
    block(x - 30, y + 28, 78, 16, 4);

    if (kind === "i4") {
      ctx.fillStyle = "#2e353e";
      block(x - 34, y - 36, 86, 32, 4);
      for (let i = 0; i < 4; i += 1) {
        ellipseFill(ctx, x - 18 + i * 18, y - 20, 6, 8, "#171b20");
      }
      ctx.fillStyle = "#6a727c";
      block(x + 40, y - 10, 18, 40, 3);
    } else if (kind === "vtwin") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.55);
      ctx.fillStyle = "#323940";
      ctx.fillRect(-12, -58, 28, 58);
      ctx.restore();
      ctx.save();
      ctx.translate(x + 8, y);
      ctx.rotate(0.35);
      ctx.fillStyle = "#2a3138";
      ctx.fillRect(-10, -48, 26, 50);
      ctx.restore();
    } else if (kind === "parallel" || kind === "triple") {
      const n = kind === "triple" ? 3 : 2;
      ctx.fillStyle = "#303840";
      block(x - 22, y - 42, n * 22 + 8, 40, 4);
      for (let i = 0; i < n; i += 1) {
        ellipseFill(ctx, x - 8 + i * 22, y - 22, 7, 10, "#161a1e");
      }
    } else if (kind === "single") {
      ctx.fillStyle = "#3a434c";
      block(x - 8, y - 52, 34, 50, 4);
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = shade("#3a434c", i % 2 ? 16 : -10);
        ctx.fillRect(x - 10, y - 48 + i * 6, 38, 4);
      }
    } else if (kind === "boxer") {
      ellipseFill(ctx, x + 8, y + 4, 34, 22, "#303840");
      ctx.fillStyle = "#3b444e";
      block(x + 28, y - 8, 48, 24, 6);
      ellipseFill(ctx, x - 20, y + 4, 16, 16, "#2a3138");
    }

    ctx.fillStyle = paint.metal || "#c5c8ce";
    block(x - 44, y + 6, 14, 28, 3);
  }

  function drawFork(ctx, L, paint) {
    const x1 = L.headX + 4;
    const y1 = L.headY + 10;
    const x2 = L.frontX - 2;
    const y2 = L.frontY;
    tube(ctx, x1, y1, x2, y2, 9, "#9aa3ad");
    tube(ctx, x1 + 8, y1 + 2, x2 + 8, y2, 7, "#6d737c");
    ctx.fillStyle = paint.primary;
    ctx.save();
    ctx.translate((L.frontX + L.headX) / 2 + 8, (L.frontY + L.headY) / 2 + 30);
    ctx.rotate(L.rake);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTank(ctx, L, kind, paint) {
    const x = (L.headX + L.pivotX) / 2 + 6;
    const y = L.seatY + 6;
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    if (kind === "sport") {
      ctx.moveTo(L.headX + 8, L.headY + 8);
      ctx.bezierCurveTo(x + 40, y - 38, x + 70, y - 8, x + 36, y + 28);
      ctx.bezierCurveTo(x - 10, y + 36, L.headX + 20, L.headY + 50, L.headX + 8, L.headY + 8);
    } else if (kind === "cafe") {
      ctx.moveTo(L.headX + 4, L.headY + 12);
      ctx.bezierCurveTo(x + 80, y - 30, x + 90, y + 10, x + 20, y + 26);
      ctx.quadraticCurveTo(L.headX + 10, L.headY + 48, L.headX + 4, L.headY + 12);
    } else if (kind === "adventure") {
      ctx.moveTo(L.headX - 6, L.headY + 10);
      ctx.bezierCurveTo(x + 20, y - 46, x + 86, y - 20, x + 54, y + 30);
      ctx.bezierCurveTo(x - 30, y + 40, L.headX - 20, L.headY + 70, L.headX - 6, L.headY + 10);
    } else if (kind === "cruiser") {
      ctx.moveTo(L.headX + 16, L.headY + 18);
      ctx.bezierCurveTo(x + 30, y - 8, x + 70, y + 8, x + 40, y + 36);
      ctx.quadraticCurveTo(L.headX + 40, y + 38, L.headX + 16, L.headY + 18);
    } else {
      ctx.moveTo(L.headX + 6, L.headY + 10);
      ctx.bezierCurveTo(x + 36, y - 28, x + 64, y + 4, x + 28, y + 30);
      ctx.bezierCurveTo(x - 20, y + 34, L.headX + 10, L.headY + 54, L.headX + 6, L.headY + 10);
    }
    ctx.fill();

    const gloss = ctx.createLinearGradient(L.headX, L.headY, x + 40, y + 40);
    gloss.addColorStop(0, "rgba(255,255,255,0.22)");
    gloss.addColorStop(0.45, "rgba(255,255,255,0.02)");
    gloss.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = gloss;
    ctx.fill();

    ctx.fillStyle = paint.stripe;
    ctx.fillRect(x - 10, y - 4, 36, 4);
    ellipseFill(ctx, x + 8, y - 8, 6, 6, "#222");
    ellipseFill(ctx, x + 8, y - 8, 3, 3, "#d0d4da");
  }

  function drawSeat(ctx, L, kind, paint) {
    const x0 = (L.headX + L.pivotX) / 2 + 18;
    const y = L.seatY;
    ctx.fillStyle = "#1a1c20";
    ctx.beginPath();
    if (kind === "cowl") {
      ctx.moveTo(x0, y + 8);
      ctx.quadraticCurveTo(L.pivotX + 10, y - 8, L.rearX + 46, y + 4);
      ctx.quadraticCurveTo(L.rearX + 70, y + 18, L.rearX + 38, y + 28);
      ctx.lineTo(x0 - 10, y + 30);
    } else if (kind === "hump") {
      ctx.moveTo(x0 - 8, y + 10);
      ctx.quadraticCurveTo(L.pivotX, y + 2, L.rearX + 70, y - 10);
      ctx.quadraticCurveTo(L.rearX + 96, y + 8, L.rearX + 50, y + 24);
      ctx.lineTo(x0 - 16, y + 28);
    } else if (kind === "rally") {
      ctx.moveTo(x0 - 20, y - 4);
      ctx.lineTo(L.rearX + 20, y - 10);
      ctx.lineTo(L.rearX + 8, y + 18);
      ctx.lineTo(x0 - 28, y + 22);
    } else if (kind === "king") {
      ctx.moveTo(x0 - 30, y + 18);
      ctx.quadraticCurveTo(L.pivotX, y + 8, L.rearX + 80, y + 4);
      ctx.lineTo(L.rearX + 86, y + 28);
      ctx.lineTo(x0 - 36, y + 36);
    } else if (kind === "pan") {
      ctx.moveTo(x0 - 16, y + 8);
      ctx.lineTo(L.rearX + 56, y + 6);
      ctx.lineTo(L.rearX + 60, y + 20);
      ctx.lineTo(x0 - 16, y + 24);
    } else {
      ctx.moveTo(x0 - 14, y + 8);
      ctx.quadraticCurveTo(L.pivotX + 20, y, L.rearX + 64, y + 8);
      ctx.lineTo(L.rearX + 58, y + 26);
      ctx.lineTo(x0 - 20, y + 30);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = paint.secondary;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawExhaust(ctx, L, kind) {
    ctx.strokeStyle = "#b7b3a8";
    ctx.fillStyle = "#8d8a82";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    const sx = L.engineX + 24;
    const sy = L.engineY + 28;
    if (kind === "high" || kind === "hex") {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + 20, sy - 40, L.pivotX, L.seatY + 8, L.rearX + 30, L.seatY + 18);
      ctx.stroke();
      ctx.fillStyle = kind === "hex" ? "#4a4e54" : "#c9c3b6";
      ctx.save();
      ctx.translate(L.rearX + 36, L.seatY + 18);
      ctx.rotate(-0.2);
      ctx.fillRect(0, -8, 64, 16);
      ctx.restore();
    } else if (kind === "megaphone") {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(L.pivotX + 40, L.pivotY + 36);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(L.pivotX + 40, L.pivotY + 30);
      ctx.lineTo(L.rearX + 90, L.pivotY + 18);
      ctx.lineTo(L.rearX + 90, L.pivotY + 48);
      ctx.lineTo(L.pivotX + 40, L.pivotY + 42);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "shotgun") {
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy);
      ctx.lineTo(L.rearX + 70, L.rearY - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy + 10);
      ctx.lineTo(L.rearX + 78, L.rearY - 6);
      ctx.stroke();
      ellipseFill(ctx, L.rearX + 74, L.rearY - 18, 7, 7, "#ddd");
      ellipseFill(ctx, L.rearX + 82, L.rearY - 6, 7, 7, "#ddd");
    } else if (kind === "under") {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(L.engineX + 70, L.engineY + 50, L.pivotX + 30, L.pivotY + 40);
      ctx.stroke();
      ctx.fillStyle = "#4e545c";
      roundRectPath(ctx, L.pivotX - 10, L.pivotY + 28, 70, 18, 8);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8);
      ctx.quadraticCurveTo(L.pivotX + 40, L.pivotY + 8, L.rearX + 58, L.seatY + 36);
      ctx.stroke();
      ctx.fillStyle = "#d7d2c8";
      ctx.save();
      ctx.translate(L.rearX + 60, L.seatY + 38);
      ctx.rotate(0.4);
      ctx.fillRect(0, -7, 52, 14);
      ctx.restore();
    }
  }

  function drawFairing(ctx, L, kind, paint) {
    if (kind === "none") return;
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    if (kind === "full") {
      ctx.moveTo(L.headX - 18, L.headY - 28);
      ctx.lineTo(L.frontX - 20, L.headY - 10);
      ctx.lineTo(L.frontX + 18, L.headY + 36);
      ctx.lineTo(L.engineX + 50, L.engineY + 8);
      ctx.lineTo(L.headX - 24, L.headY + 70);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(80, 160, 220, 0.28)";
      ctx.beginPath();
      ctx.moveTo(L.headX - 8, L.headY - 26);
      ctx.lineTo(L.frontX - 28, L.headY - 8);
      ctx.lineTo(L.headX + 8, L.headY + 8);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "half") {
      ctx.moveTo(L.headX - 14, L.headY - 16);
      ctx.lineTo(L.frontX - 10, L.headY + 8);
      ctx.lineTo(L.headX + 20, L.headY + 42);
      ctx.lineTo(L.headX - 20, L.headY + 36);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "beak") {
      ctx.fillStyle = paint.secondary;
      ctx.moveTo(L.headX - 10, L.headY + 20);
      ctx.lineTo(L.frontX - 6, L.frontY - L.frontR + 16);
      ctx.lineTo(L.headX + 16, L.headY + 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(80,160,220,0.25)";
      ctx.beginPath();
      ctx.moveTo(L.headX - 20, L.headY - 36);
      ctx.lineTo(L.headX + 30, L.headY - 58);
      ctx.lineTo(L.headX + 36, L.headY - 8);
      ctx.lineTo(L.headX - 8, L.headY + 4);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "number") {
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(L.headX - 8, L.headY - 22, 36, 28);
      ctx.fillStyle = paint.stripe;
      ctx.font = "12px IBM Plex Sans";
      ctx.fillText("27", L.headX + 2, L.headY - 4);
    } else if (kind === "flyscreen") {
      ctx.fillStyle = "rgba(80,160,220,0.22)";
      ctx.beginPath();
      ctx.moveTo(L.headX - 6, L.headY - 8);
      ctx.lineTo(L.headX + 28, L.headY - 26);
      ctx.lineTo(L.headX + 24, L.headY + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBars(ctx, L, kind) {
    ctx.strokeStyle = "#c5c8ce";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    const x = L.headX;
    const y = L.headY - 6;
    ctx.beginPath();
    if (kind === "clipon" || kind === "clubman") {
      ctx.moveTo(x - 28, y + 10);
      ctx.lineTo(x + 34, y + 16);
    } else if (kind === "ape") {
      ctx.moveTo(x - 18, y);
      ctx.lineTo(x - 22, y - 46);
      ctx.lineTo(x + 18, y - 50);
      ctx.lineTo(x + 16, y);
    } else if (kind === "taper" || kind === "high") {
      ctx.moveTo(x - 36, y - 28);
      ctx.lineTo(x, y - 8);
      ctx.lineTo(x + 40, y - 30);
    } else {
      ctx.moveTo(x - 32, y - 8);
      ctx.lineTo(x + 36, y - 10);
    }
    ctx.stroke();
    ellipseFill(ctx, x - 30, y - (kind === "ape" ? 46 : kind === "taper" || kind === "high" ? 28 : 4), 4, 4, "#111");
    ellipseFill(ctx, x + 34, y - (kind === "ape" ? 50 : kind === "taper" || kind === "high" ? 30 : 6), 4, 4, "#111");
  }

  function drawHeadlight(ctx, L, kind, on, t) {
    const x = L.headX + 22;
    const y = L.headY + 18;
    const glow = on ? 0.35 + Math.sin(t * 3) * 0.05 : 0;
    if (kind === "twin") {
      ellipseFill(ctx, x + 8, y - 8, 10, 8, "#dfe7f2");
      ellipseFill(ctx, x + 8, y + 10, 10, 8, "#dfe7f2");
    } else if (kind === "adv") {
      ctx.fillStyle = "#dfe7f2";
      ctx.fillRect(x, y - 12, 22, 28);
    } else if (kind === "tiny") {
      ellipseFill(ctx, x + 4, y + 4, 8, 8, "#e8eef6");
    } else if (kind === "bucket") {
      ellipseFill(ctx, x + 6, y + 6, 16, 16, "#222");
      ellipseFill(ctx, x + 6, y + 6, 12, 12, "#eef3fa");
    } else if (kind === "projector") {
      ctx.fillStyle = "#1a1d22";
      ctx.fillRect(x, y - 6, 20, 18);
      ellipseFill(ctx, x + 12, y + 3, 6, 6, "#e8eef6");
    } else {
      ellipseFill(ctx, x + 6, y + 2, 14, 14, "#222");
      ellipseFill(ctx, x + 6, y + 2, 11, 11, "#eef3fa");
    }
    if (on) {
      const beam = ctx.createLinearGradient(x, y, x + 260, y + 20);
      beam.addColorStop(0, `rgba(255, 244, 210, ${0.22 + glow})`);
      beam.addColorStop(1, "rgba(255, 244, 210, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x + 16, y - 8);
      ctx.lineTo(x + 280, y - 40);
      ctx.lineTo(x + 280, y + 70);
      ctx.lineTo(x + 16, y + 16);
      ctx.fill();
    }
  }

  function drawChain(ctx, L, t) {
    ctx.strokeStyle = "#6a6e74";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath();
    ctx.moveTo(L.rearX + 16, L.rearY);
    ctx.lineTo(L.engineX + 20, L.engineY + 30);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawBike(ctx, catalog, build, opts) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const t = (opts && opts.t) || 0;
    const lights = !!(opts && opts.lights);
    const L = layout(catalog, build);
    const paint = paintOf(catalog, build.paint);
    const parts = {};
    for (const slot of catalog.slots) {
      parts[slot.id] = partOf(catalog, slot.id, build.parts[slot.id]);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w / 980, h / 560);
    ctx.translate((w - 980 * scale) / 2, (h - 560 * scale) / 2);
    ctx.scale(scale, scale);

    drawFloor(ctx, 980, 560, L);
    drawWheel(ctx, L.rearX, L.rearY, L.rearR, L.rearW, parts.ruedas.draw, parts.frenos.draw !== "combo", t);
    drawChain(ctx, L, t);
    drawSwingarm(ctx, L, parts.chasis.draw);
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    ctx.ellipse(L.rearX + 18, L.rearY - L.rearR + 18, 28, 10, -0.4, 0, Math.PI * 2);
    ctx.fill();
    drawExhaust(ctx, L, parts.escape.draw);
    drawFrame(ctx, L, parts.chasis.draw, paint);
    drawEngine(ctx, L, parts.motor.draw, paint);
    ctx.fillStyle = "#2a2e34";
    ctx.fillRect(L.engineX + 18, L.engineY + 44, 16, 5);
    ctx.fillRect(L.pivotX - 24, L.pivotY + 22, 14, 5);
    drawWheel(ctx, L.frontX, L.frontY, L.frontR, L.frontW, parts.ruedas.draw, true, t);
    drawCaliper(ctx, L.frontX, L.frontY, L.frontR, parts.frenos.draw === "radial" ? "#c1121f" : "#444");
    drawFork(ctx, L, paint);
    drawTank(ctx, L, parts.tanque.draw, paint);
    drawSeat(ctx, L, parts.asiento.draw, paint);
    drawFairing(ctx, L, parts.carenado.draw, paint);
    drawBars(ctx, L, parts.manillar.draw);
    drawHeadlight(ctx, L, parts.faros.draw, lights, t);
    ctx.fillStyle = "#9aa3ad";
    ctx.fillRect(L.headX + 10, L.headY + 6, 10, 6);
    ctx.fillStyle = "#c1121f";
    ctx.fillRect(L.rearX + 44, L.seatY + 18, 10, 6);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawRadar(ctx, radar) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2 + 6;
    const r = Math.min(w, h) * 0.38;
    const n = radar.length;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let ring = 1; ring <= 4; ring += 1) {
      ctx.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const a = -Math.PI / 2 + (i % n) * ((Math.PI * 2) / n);
        const rr = (r * ring) / 4;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    radar.forEach((item, i) => {
      const a = -Math.PI / 2 + i * ((Math.PI * 2) / n);
      const rr = (r * item.value) / 100;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 106, 0, 0.28)";
    ctx.strokeStyle = "#ff6a00";
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9a9386";
    ctx.font = "11px IBM Plex Sans";
    ctx.textAlign = "center";
    radar.forEach((item, i) => {
      const a = -Math.PI / 2 + i * ((Math.PI * 2) / n);
      const x = cx + Math.cos(a) * (r + 16);
      const y = cy + Math.sin(a) * (r + 16);
      ctx.fillText(item.label, x, y);
    });
  }

  global.MotoFlashDraw = { drawBike, drawRadar, layout };
})(window);
