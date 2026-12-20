import { PALETTE, VIEW, clamp, lerp } from "./config.js";
import { nextRing } from "./world.js";

const W = VIEW.width;
const H = VIEW.height;

function roundedPanel(ctx, x, y, width, height, radius = 16, fill = PALETTE.panel, stroke = PALETTE.panelLine) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, value, x, y, size = 18, color = PALETTE.cream, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function project(state, worldX, altitude, ahead) {
  const depth = clamp(ahead, 18, 2600);
  const scale = 760 / (depth + 180);
  const horizon = VIEW.horizon - state.pitch * 2.1 + state.roll * 0.35;
  return {
    x: W / 2 + (worldX - state.x) * 430 * scale - state.roll * 2.2,
    y: horizon + (state.altitude - altitude) * 0.42 * scale + 205 * scale,
    scale,
    horizon,
  };
}

function drawSky(ctx, state, time) {
  const horizon = VIEW.horizon - state.pitch * 2.1;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 90);
  sky.addColorStop(0, "#123a6d");
  sky.addColorStop(0.42, "#4f8fc4");
  sky.addColorStop(0.72, "#f6b26b");
  sky.addColorStop(1, "#ffe0a3");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const sunX = W * 0.72 - state.heading * 0.35;
  const sunY = horizon - 118;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
  glow.addColorStop(0, "rgba(255,244,190,0.95)");
  glow.addColorStop(0.22, "rgba(255,196,96,0.55)");
  glow.addColorStop(1, "rgba(255,160,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 230, sunY - 230, 460, 460);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3c4";
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 173 + time * 2) % W;
    const y = 28 + ((i * 67) % 150);
    ctx.fillStyle = i % 3 ? "#ffffff" : "#ffe9ad";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
  return horizon;
}

function drawSea(ctx, state, horizon, time) {
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, "#f2b879");
  sea.addColorStop(0.16, "#3d91b8");
  sea.addColorStop(0.55, "#12618f");
  sea.addColorStop(1, "#073b63");
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(W, horizon);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = "rgba(190,240,255,0.20)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 24; i += 1) {
    const t = i / 23;
    const y = horizon + Math.pow(t, 1.75) * (H - horizon);
    const drift = ((state.distance * (0.025 + t * 0.09) + time * 8) % 90) - 45;
    ctx.beginPath();
    for (let x = -80; x <= W + 80; x += 90) {
      ctx.moveTo(x + drift, y);
      ctx.lineTo(x + 42 + drift, y + Math.sin(x * 0.02 + i) * 2);
    }
    ctx.stroke();
  }
  const reflection = ctx.createLinearGradient(W * 0.62, horizon, W * 0.82, H);
  reflection.addColorStop(0, "rgba(255,214,130,0.48)");
  reflection.addColorStop(1, "rgba(255,214,130,0)");
  ctx.fillStyle = reflection;
  ctx.beginPath();
  ctx.moveTo(W * 0.68, horizon);
  ctx.lineTo(W * 0.78, horizon);
  ctx.lineTo(W * 0.92, H);
  ctx.lineTo(W * 0.52, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIsland(ctx, state, island) {
  const ahead = island.distance - state.distance;
  if (ahead < -180 || ahead > 2400) return;
  const base = project(state, island.side * island.offset, 0, ahead);
  const width = island.width * base.scale;
  const height = island.height * base.scale;
  if (width < 8) return;
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.fillStyle = "rgba(4,42,66,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 8 * base.scale, width * 0.58, height * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  const sand = ctx.createLinearGradient(0, -height, 0, height);
  sand.addColorStop(0, "#ffe6a8");
  sand.addColorStop(0.55, "#d9b978");
  sand.addColorStop(1, "#8f7448");
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.ellipse(0, 0, width * 0.55, height * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  const green = ctx.createLinearGradient(0, -height * 1.4, 0, 0);
  green.addColorStop(0, island.hue > 0.5 ? "#69b96f" : "#3f9d72");
  green.addColorStop(1, "#175c46");
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.moveTo(-width * 0.48, 0);
  ctx.quadraticCurveTo(-width * 0.28, -height * 1.25, -width * 0.05, -height * 0.72);
  ctx.quadraticCurveTo(width * 0.16, -height * 1.55, width * 0.34, -height * 0.62);
  ctx.quadraticCurveTo(width * 0.5, -height * 0.25, width * 0.48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(20,70,45,0.75)";
  ctx.lineWidth = Math.max(1, 3 * base.scale);
  for (let i = 0; i < island.palms; i += 1) {
    const px = -width * 0.34 + i * width * 0.14;
    const py = -height * (0.38 + (i % 3) * 0.13);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 8 * base.scale, py - 28 * base.scale, px + 18 * base.scale, py - 48 * base.scale);
    ctx.stroke();
    for (let leaf = -2; leaf <= 2; leaf += 1) {
      ctx.beginPath();
      ctx.moveTo(px + 18 * base.scale, py - 48 * base.scale);
      ctx.quadraticCurveTo(px + (18 + leaf * 13) * base.scale, py - 66 * base.scale, px + (18 + leaf * 25) * base.scale, py - 50 * base.scale);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCloud(ctx, state, cloud, time) {
  const ahead = cloud.distance - state.distance;
  if (ahead < 260 || ahead > 2300) return;
  const point = project(state, cloud.x, cloud.altitude, ahead);
  const scale = Math.min(0.72, point.scale * cloud.scale);
  if (scale < 0.035) return;
  ctx.save();
  ctx.translate(point.x + Math.sin(time * 0.2 + cloud.distance) * 8 * scale, point.y);
  ctx.globalAlpha = clamp(0.22 + scale * 0.72, 0.28, 0.72);
  const fill = cloud.shade > 0.72 ? "#7d8aa5" : "#fff4df";
  ctx.fillStyle = fill;
  for (const [x, y, rx, ry] of [[-70, 8, 72, 28], [-25, -14, 72, 42], [35, -8, 82, 38], [82, 12, 58, 25]]) {
    ctx.beginPath();
    ctx.ellipse(x * scale, y * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStorm(ctx, state, storm, time) {
  const ahead = storm.distance - state.distance;
  if (ahead < -80 || ahead > 2100) return;
  const point = project(state, storm.x, 980, ahead);
  const scale = point.scale;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.globalAlpha = clamp(0.35 + scale * 0.8, 0.4, 0.92);
  ctx.fillStyle = "#34445e";
  for (const [x, y, rx, ry] of [[-120, 20, 120, 54], [-35, -42, 130, 76], [70, -25, 125, 66], [135, 28, 95, 45]]) {
    ctx.beginPath();
    ctx.ellipse(x * scale, y * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(170,225,255,0.45)";
  ctx.lineWidth = Math.max(1, 2.4 * scale);
  for (let i = -5; i <= 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 28 * scale, 48 * scale);
    ctx.lineTo((i * 28 - 24) * scale, 150 * scale);
    ctx.stroke();
  }
  if (Math.sin(time * 7 + storm.distance) > 0.72) {
    ctx.strokeStyle = "#fff6a8";
    ctx.lineWidth = Math.max(2, 5 * scale);
    ctx.beginPath();
    ctx.moveTo(10 * scale, 35 * scale);
    ctx.lineTo(-18 * scale, 105 * scale);
    ctx.lineTo(12 * scale, 100 * scale);
    ctx.lineTo(-28 * scale, 185 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRing(ctx, state, ring, isNext, time) {
  const ahead = ring.distance - state.distance;
  if (ahead < -40 || ahead > 2300 || ring.passed !== null) return;
  const point = project(state, ring.x, ring.altitude, ahead);
  const radius = ring.radius * point.scale;
  if (radius < 4) return;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(Math.sin(time * 1.4 + ring.id) * 0.025);
  ctx.shadowColor = isNext ? PALETTE.gold : PALETTE.cyan;
  ctx.shadowBlur = isNext ? 28 : 12;
  ctx.strokeStyle = isNext ? PALETTE.gold : "rgba(105,215,255,0.82)";
  ctx.lineWidth = Math.max(2, 11 * point.scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1, 2.4 * point.scale);
  ctx.setLineDash([10 * point.scale, 8 * point.scale]);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.88, radius * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (isNext && radius > 18) text(ctx, `RING ${ring.id}`, 0, -radius - 18, clamp(13 + radius * 0.12, 14, 24), PALETTE.gold, "center", 900);
  ctx.restore();
}

function drawRunway(ctx, state, world) {
  const ahead = world.runwayDistance - state.distance;
  if (ahead < -80 || ahead > 2600) return;
  const near = project(state, 0, 0, Math.max(35, ahead - 620));
  const far = project(state, 0, 0, ahead + 520);
  const nearHalf = 230 * near.scale;
  const farHalf = 230 * far.scale;
  ctx.save();
  ctx.fillStyle = "#26313d";
  ctx.beginPath();
  ctx.moveTo(near.x - nearHalf, near.y + 70 * near.scale);
  ctx.lineTo(far.x - farHalf, far.y);
  ctx.lineTo(far.x + farHalf, far.y);
  ctx.lineTo(near.x + nearHalf, near.y + 70 * near.scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(1.5, 5 * near.scale);
  ctx.beginPath();
  ctx.moveTo(near.x - nearHalf, near.y + 70 * near.scale);
  ctx.lineTo(far.x - farHalf, far.y);
  ctx.moveTo(near.x + nearHalf, near.y + 70 * near.scale);
  ctx.lineTo(far.x + farHalf, far.y);
  ctx.stroke();
  ctx.fillStyle = "#fff7df";
  for (let i = 0; i < 8; i += 1) {
    const t = i / 7;
    const x = lerp(near.x, far.x, t);
    const y = lerp(near.y + 48 * near.scale, far.y + 8 * far.scale, t);
    const w = lerp(13 * near.scale, 5 * far.scale, t);
    const h = lerp(34 * near.scale, 10 * far.scale, t);
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const t = i / 5;
      const x = lerp(near.x + side * nearHalf, far.x + side * farHalf, t);
      const y = lerp(near.y + 62 * near.scale, far.y, t);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, 7 * lerp(near.scale, far.scale, t)), 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? PALETTE.mint : PALETTE.gold;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawUmbrellaMark(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, 34, Math.PI, 0);
  ctx.stroke();
  for (const offset of [-22, 0, 22]) {
    ctx.beginPath();
    ctx.moveTo(offset, -Math.sqrt(Math.max(0, 34 * 34 - offset * offset)));
    ctx.quadraticCurveTo(offset * 0.55, -4, offset, 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(0, 30);
  ctx.quadraticCurveTo(0, 43, 13, 38);
  ctx.stroke();
  ctx.restore();
}

function drawAircraft(ctx, state, time) {
  const bob = Math.sin(time * 2.2) * 3;
  const x = W / 2 + state.roll * 2.4;
  const y = 500 + bob - state.pitch * 1.15;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(state.roll * Math.PI / 180 * 0.72);

  ctx.fillStyle = "rgba(3,25,42,0.28)";
  ctx.beginPath();
  ctx.ellipse(12, 128, 190, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#0d5c73");
  wing.addColorStop(0.48, "#f4f7f2");
  wing.addColorStop(0.52, "#ffd166");
  wing.addColorStop(1, "#0d5c73");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-28, -8);
  ctx.lineTo(-278, 58);
  ctx.quadraticCurveTo(-292, 76, -258, 82);
  ctx.lineTo(-42, 48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -8);
  ctx.lineTo(278, 58);
  ctx.quadraticCurveTo(292, 76, 258, 82);
  ctx.lineTo(42, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff6b6b";
  ctx.beginPath(); ctx.ellipse(-266, 68, 16, 9, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7dffcb";
  ctx.beginPath(); ctx.ellipse(266, 68, 16, 9, 0.25, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#14566e";
  ctx.beginPath();
  ctx.moveTo(-18, 42);
  ctx.lineTo(-112, 112);
  ctx.lineTo(-82, 122);
  ctx.lineTo(-8, 72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, 42);
  ctx.lineTo(112, 112);
  ctx.lineTo(82, 122);
  ctx.lineTo(8, 72);
  ctx.closePath();
  ctx.fill();

  const body = ctx.createLinearGradient(-58, -90, 58, 105);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.42, "#dcecf2");
  body.addColorStop(0.72, "#8fb8c9");
  body.addColorStop(1, "#315f76");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.bezierCurveTo(48, -92, 58, -28, 48, 48);
  ctx.bezierCurveTo(40, 104, 18, 132, 0, 138);
  ctx.bezierCurveTo(-18, 132, -40, 104, -48, 48);
  ctx.bezierCurveTo(-58, -28, -48, -92, 0, -112);
  ctx.fill();
  ctx.strokeStyle = "rgba(7,35,54,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(-49, 18);
  ctx.quadraticCurveTo(0, 42, 49, 18);
  ctx.lineTo(44, 48);
  ctx.quadraticCurveTo(0, 72, -44, 48);
  ctx.closePath();
  ctx.fill();

  const canopy = ctx.createLinearGradient(-34, -88, 34, -18);
  canopy.addColorStop(0, "#b9f3ff");
  canopy.addColorStop(0.45, "#276b91");
  canopy.addColorStop(1, "#0a2d4d");
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -52, 34, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-8, -62, 15, 30, -0.25, Math.PI * 1.05, Math.PI * 1.72);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, -116);
  ctx.rotate(time * (18 + state.throttle * 28));
  ctx.fillStyle = "rgba(240,248,255,0.20)";
  ctx.beginPath(); ctx.ellipse(0, 0, 92, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(20,38,54,0.72)";
  ctx.beginPath(); ctx.ellipse(-48, 0, 52, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(48, 0, 52, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -116, 13, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd166";
  ctx.fill();

  drawUmbrellaMark(ctx, 0, 86, 0.62);
  ctx.restore();
}

function drawCockpit(ctx, state, time) {
  ctx.save();
  ctx.fillStyle = "rgba(8,20,32,0.96)";
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 500);
  ctx.quadraticCurveTo(W * 0.24, 438, W * 0.5, 462);
  ctx.quadraticCurveTo(W * 0.76, 438, W, 500);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.5)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#dcecf2";
  ctx.beginPath();
  ctx.ellipse(W / 2, 468, 72, 34, 0, Math.PI, 0);
  ctx.fill();
  ctx.save();
  ctx.translate(W / 2, 438);
  ctx.rotate(time * 34);
  ctx.fillStyle = "rgba(230,245,255,0.22)";
  ctx.beginPath(); ctx.ellipse(0, 0, 150, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const gauges = [
    ["ALT", state.altitude / 1600, `${Math.round(state.altitude)} ft`],
    ["SPD", state.speed / 220, `${Math.round(state.speed)} kt`],
    ["HDG", state.heading / 360, `${String(Math.round(state.heading)).padStart(3, "0")}°`],
    ["FUEL", state.fuel / 100, `${Math.round(state.fuel)}%`],
  ];
  gauges.forEach(([label, value, readout], index) => {
    const x = 330 + index * 175;
    const y = 590;
    ctx.beginPath(); ctx.arc(x, y, 62, 0, Math.PI * 2);
    ctx.fillStyle = "#0d2438"; ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3; ctx.stroke();
    for (let tick = 0; tick < 12; tick += 1) {
      const angle = Math.PI * 0.75 + tick * Math.PI * 1.5 / 11;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * 48, y + Math.sin(angle) * 48);
      ctx.lineTo(x + Math.cos(angle) * 56, y + Math.sin(angle) * 56);
      ctx.strokeStyle = "rgba(255,247,223,0.75)"; ctx.lineWidth = 2; ctx.stroke();
    }
    const angle = Math.PI * 0.75 + clamp(value, 0, 1) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * 44, y + Math.sin(angle) * 44);
    ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, label, x, y - 28, 15, PALETTE.gold, "center", 900);
    text(ctx, readout, x, y + 34, 17, PALETTE.cream, "center", 800);
  });
  drawUmbrellaMark(ctx, 128, 610, 0.9);
  text(ctx, "SKY COURIER", 128, 674, 17, PALETTE.gold, "center", 900);
  ctx.restore();
}

function bar(ctx, x, y, width, value, color, label) {
  text(ctx, label, x, y - 13, 12, "rgba(255,247,223,0.78)", "left", 800);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, width, 10, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, width * clamp(value, 0, 1), 10, 5); ctx.fill();
}

function drawHud(ctx, state, world) {
  const ring = nextRing(world, state.distance);
  roundedPanel(ctx, 24, 22, 342, 112, 18);
  text(ctx, world.mission.name.toUpperCase(), 44, 48, 17, PALETTE.gold, "left", 900);
  text(ctx, `Cargo: ${world.mission.cargo}`, 44, 76, 16, PALETTE.cream, "left", 700);
  text(ctx, ring ? `Next ring ${Math.max(0, Math.round(ring.distance - state.distance))} m` : "Final approach · Coral Strip", 44, 104, 16, PALETTE.mint, "left", 800);

  roundedPanel(ctx, 438, 20, 404, 82, 18, "rgba(5,18,32,0.62)");
  const readings = [
    ["ALT", `${Math.round(state.altitude)} ft`],
    ["SPD", `${Math.round(state.speed)} kt`],
    ["HDG", `${String(Math.round(state.heading)).padStart(3, "0")}°`],
  ];
  readings.forEach(([label, value], index) => {
    const x = 505 + index * 135;
    text(ctx, label, x, 42, 13, PALETTE.gold, "center", 900);
    text(ctx, value, x, 72, 25, PALETTE.cream, "center", 900);
  });

  roundedPanel(ctx, 914, 22, 342, 112, 18);
  text(ctx, `SCORE ${Math.round(state.score).toLocaleString()}`, 1236, 46, 20, PALETTE.cream, "right", 900);
  bar(ctx, 940, 76, 128, state.fuel / 100, PALETTE.gold, "FUEL");
  bar(ctx, 1096, 76, 128, state.hull / 100, PALETTE.mint, "HULL");
  text(ctx, `Rings ${state.ringsPassed}/${world.rings.length} · Combo ×${state.combo}`, 1236, 112, 15, PALETTE.cyan, "right", 800);

  ctx.save();
  ctx.strokeStyle = "rgba(255,247,223,0.82)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, 330, 25, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 48, 330); ctx.lineTo(W / 2 - 16, 330);
  ctx.moveTo(W / 2 + 16, 330); ctx.lineTo(W / 2 + 48, 330);
  ctx.moveTo(W / 2, 292); ctx.lineTo(W / 2, 312);
  ctx.stroke();
  ctx.restore();

  if (state.camera !== "cockpit") roundedPanel(ctx, 24, 604, 300, 92, 16, "rgba(5,18,32,0.58)");
  if (state.camera !== "cockpit") text(ctx, "MOUSE steer · A/D roll · ↑/↓ pitch", 42, 630, 14, PALETTE.cream, "left", 750);
  if (state.camera !== "cockpit") text(ctx, "W/S throttle · SPACE flaps · C camera", 42, 656, 14, PALETTE.cream, "left", 750);
  if (state.camera !== "cockpit") text(ctx, `Throttle ${Math.round(state.throttle * 100)}% · ${state.camera.toUpperCase()} CAM`, 42, 680, 14, PALETTE.gold, "left", 850);

  roundedPanel(ctx, 986, 574, 270, 122, 16, "rgba(5,18,32,0.62)");
  text(ctx, "ROUTE", 1008, 596, 13, PALETTE.gold, "left", 900);
  ctx.strokeStyle = "rgba(105,215,255,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1018, 664); ctx.quadraticCurveTo(1110, 604, 1222, 650); ctx.stroke();
  world.rings.forEach((item) => {
    const t = item.distance / world.runwayDistance;
    const x = 1018 + t * 204;
    const y = 664 - Math.sin(t * Math.PI) * 48 + t * -14;
    ctx.beginPath(); ctx.arc(x, y, item.passed === true ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = item.passed === true ? PALETTE.mint : item.passed === false ? PALETTE.coral : PALETTE.gold;
    ctx.fill();
  });
  const progress = clamp(state.distance / world.runwayDistance, 0, 1);
  ctx.beginPath(); ctx.arc(1018 + progress * 204, 664 - Math.sin(progress * Math.PI) * 48 - progress * 14, 8, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  text(ctx, `${Math.max(0, Math.round(world.runwayDistance - state.distance))} m to runway`, 1236, 596, 13, PALETTE.mint, "right", 800);

  if (state.messageTimer > 0) {
    roundedPanel(ctx, 440, 124, 400, 48, 24, "rgba(5,18,32,0.76)", "rgba(125,255,203,0.7)");
    text(ctx, state.message, W / 2, 149, 19, PALETTE.cream, "center", 900);
  }
  if (state.storm > 0.24) {
    text(ctx, "⚠ SQUALL TURBULENCE", W / 2, 196, 20, "#ffe08a", "center", 950);
  }
}

function drawOverlay(ctx, state, world) {
  if (state.mode === "playing") return;
  ctx.save();
  ctx.fillStyle = state.mode === "menu" ? "rgba(4,13,26,0.30)" : "rgba(4,13,26,0.58)";
  ctx.fillRect(0, 0, W, H);
  if (state.mode === "menu") {
    drawUmbrellaMark(ctx, W / 2, 142, 1.05);
    text(ctx, "GOLDEN UMBRELLA", W / 2, 214, 52, PALETTE.cream, "center", 950);
    text(ctx, "SKY COURIER", W / 2, 258, 31, PALETTE.gold, "center", 950);
    roundedPanel(ctx, 386, 292, 508, 116, 20, "rgba(5,18,32,0.78)");
    text(ctx, world.mission.briefing, W / 2, 322, 19, PALETTE.cream, "center", 750);
    text(ctx, "Thread rings · dodge squalls · land the cargo", W / 2, 354, 17, PALETTE.mint, "center", 800);
    text(ctx, "PRESS ENTER OR CLICK TO FLY", W / 2, 382, 18, PALETTE.gold, "center", 950);
  } else {
    roundedPanel(ctx, 356, 178, 568, 330, 26, "rgba(5,18,32,0.88)");
    const title = state.mode === "paused" ? "PAUSED" : state.mode === "complete" ? "DELIVERY COMPLETE" : "FLIGHT ENDED";
    text(ctx, title, W / 2, 232, 42, PALETTE.cream, "center", 950);
    if (state.result) {
      text(ctx, state.result.label, W / 2, 292, 28, PALETTE.gold, "center", 900);
      text(ctx, `Landing ${state.result.score}/100 · Rings ${state.ringsPassed}/${world.rings.length}`, W / 2, 338, 20, PALETTE.cream, "center", 800);
      text(ctx, `Score ${Math.round(state.score).toLocaleString()} · Hull ${Math.round(state.hull)}% · Fuel ${Math.round(state.fuel)}%`, W / 2, 374, 18, PALETTE.mint, "center", 800);
    } else {
      text(ctx, "The archipelago is waiting under the golden umbrella.", W / 2, 306, 19, PALETTE.cream, "center", 750);
    }
    text(ctx, state.mode === "paused" ? "P resume · R restart" : "ENTER next sortie · R fly again", W / 2, 448, 19, PALETTE.gold, "center", 900);
  }
  ctx.restore();
}

export function renderFlight(ctx, state, world, time) {
  ctx.clearRect(0, 0, W, H);
  const horizon = drawSky(ctx, state, time);
  drawSea(ctx, state, horizon, time);
  const sortedIslands = [...world.islands].sort((a, b) => b.distance - a.distance);
  sortedIslands.forEach((island) => drawIsland(ctx, state, island));
  drawRunway(ctx, state, world);
  const ring = nextRing(world, state.distance);
  world.storms.forEach((storm) => drawStorm(ctx, state, storm, time));
  [...world.clouds].sort((a, b) => b.distance - a.distance).forEach((cloud) => drawCloud(ctx, state, cloud, time));
  [...world.rings].sort((a, b) => b.distance - a.distance).forEach((item) => drawRing(ctx, state, item, item === ring, time));
  if (state.camera === "cockpit") drawCockpit(ctx, state, time);
  else drawAircraft(ctx, state, time);
  drawHud(ctx, state, world);
  drawOverlay(ctx, state, world);
}
