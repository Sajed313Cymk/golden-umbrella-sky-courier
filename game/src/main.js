import { MISSIONS, clamp, wrapHeading } from "./config.js";
import { createWorld, landingGrade, stormAt } from "./world.js";
import { renderFlight } from "./render.js";
import { FlightAudio } from "./audio.js";

const canvas = document.querySelector("#flight-canvas");
const ctx = canvas.getContext("2d");
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let missionIndex = clamp(Number(params.get("mission") || 0), 0, MISSIONS.length - 1);
let world = createWorld(missionIndex, Number(params.get("seed") || 20261220));
let state = freshState();
let keys = new Set();
let pointer = { x: 0.5, y: 0.5, active: false };
let tilt = { active: false, beta: 0, gamma: 0, baseBeta: null };
let lastTime = performance.now();

function freshState() {
  return {
    mode: "menu",
    camera: "chase",
    distance: 0,
    x: 0,
    altitude: 780,
    speed: 118,
    heading: 42,
    pitch: 2,
    roll: 0,
    throttle: 0.68,
    verticalSpeed: 0,
    fuel: 100,
    hull: 100,
    score: 0,
    combo: 1,
    ringsPassed: 0,
    storm: 0,
    message: "",
    messageTimer: 0,
    result: null,
    elapsed: 0,
  };
}

function reset(nextMission = missionIndex, keepScore = false) {
  missionIndex = clamp(nextMission, 0, MISSIONS.length - 1);
  world = createWorld(missionIndex, 20261220 + missionIndex * 101);
  const score = keepScore ? state.score : 0;
  state = freshState();
  state.score = score;
}

function startFlight() {
  if (state.mode === "complete") reset((missionIndex + 1) % MISSIONS.length, true);
  if (state.mode === "crashed") reset(missionIndex, false);
  state.mode = "playing";
  state.message = world.mission.briefing;
  state.messageTimer = 3.2;
  audio.start();
  enableTilt();
}

async function enableTilt() {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== "granted") return;
    }
    tilt.baseBeta = null;
  } catch {
    // Touch and keyboard controls still work if tilt permission is unavailable.
  }
}

function finishFlight() {
  const result = landingGrade({
    lateral: state.x,
    altitude: state.altitude,
    speed: state.speed,
    verticalSpeed: state.verticalSpeed,
  });
  state.result = result;
  state.mode = result.safe && state.hull > 0 ? "complete" : "crashed";
  if (state.mode === "complete") {
    state.score += world.mission.reward + result.score * 18 + Math.round(state.fuel) * 4 + Math.round(state.hull) * 3;
  }
  audio.chime(state.mode === "complete");
}

function checkRings(previousDistance) {
  for (const ring of world.rings) {
    if (ring.passed !== null || previousDistance >= ring.distance || state.distance < ring.distance) continue;
    const lateralError = Math.abs(state.x - ring.x);
    const altitudeError = Math.abs(state.altitude - ring.altitude);
    const inside = lateralError < 0.34 && altitudeError < 205;
    ring.passed = inside;
    if (inside) {
      const precision = clamp(1 - (lateralError / 0.34 + altitudeError / 205) / 2, 0.15, 1);
      const points = Math.round((450 + precision * 650) * state.combo);
      state.score += points;
      state.ringsPassed += 1;
      state.combo = Math.min(8, state.combo + 1);
      state.fuel = clamp(state.fuel + 2.5, 0, 100);
      state.message = `Ring ${ring.id} clean · +${points.toLocaleString()} · combo ×${state.combo}`;
      audio.chime(true);
    } else {
      state.combo = 1;
      state.message = `Ring ${ring.id} missed · line up the gold gate`;
      audio.chime(false);
    }
    state.messageTimer = 2.4;
  }
}

function update(dt, time) {
  state.elapsed += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  if (state.mode !== "playing") {
    state.roll *= 0.96;
    return;
  }

  const left = keys.has("a") || keys.has("arrowleft");
  const right = keys.has("d") || keys.has("arrowright");
  const climb = keys.has("arrowup");
  const descend = keys.has("arrowdown");
  if (keys.has("w")) state.throttle = clamp(state.throttle + dt * 0.48, 0.18, 1);
  if (keys.has("s")) state.throttle = clamp(state.throttle - dt * 0.55, 0.12, 1);

  let targetRoll = (right ? 46 : 0) - (left ? 46 : 0);
  let targetPitch = (climb ? 20 : 0) - (descend ? 18 : 0);
  if (pointer.active) {
    const steerX = clamp((pointer.x - 0.5) * 2.35, -1, 1);
    const steerY = clamp((0.5 - pointer.y) * 2.1, -1, 1);
    targetRoll += steerX * 52;
    targetPitch += steerY * 24;
  }
  if (tilt.active && tilt.baseBeta !== null) {
    targetRoll += clamp(tilt.gamma / 26, -1, 1) * 52;
    targetPitch += clamp((tilt.beta - tilt.baseBeta) / 21, -1, 1) * 26;
  }
  state.storm = stormAt(world, state.distance, state.x);
  const turbulence = state.storm * Math.sin(time * 11 + state.distance * 0.02) * 13;
  state.roll += (clamp(targetRoll + turbulence, -58, 58) - state.roll) * Math.min(1, dt * 8.5);
  state.pitch += (clamp(targetPitch + turbulence * 0.35, -28, 28) - state.pitch) * Math.min(1, dt * 7);
  state.x = clamp(state.x + Math.sin(state.roll * Math.PI / 180) * dt * (1.28 + state.speed / 190), -1.45, 1.45);
  state.heading = wrapHeading(state.heading + state.roll * dt * 0.58);

  const flapDrag = keys.has(" ") ? 24 : 0;
  const targetSpeed = 54 + state.throttle * 132 - Math.max(0, state.pitch) * 1.15 - flapDrag;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.72);
  state.verticalSpeed = state.pitch * 2.15 + (state.speed - 92) * 0.08 - (keys.has(" ") ? 5 : 0);
  state.altitude = clamp(state.altitude + state.verticalSpeed * dt * 4.2, 35, 1650);

  const previousDistance = state.distance;
  state.distance += state.speed * dt * 2.05;
  state.fuel = clamp(state.fuel - dt * (0.72 + state.throttle * 1.05), 0, 100);
  if (state.storm > 0.52) state.hull = clamp(state.hull - dt * (state.storm - 0.45) * 7, 0, 100);
  if (state.altitude <= 42 && state.distance < world.runwayDistance - 420) state.hull = clamp(state.hull - dt * 18, 0, 100);
  state.score += dt * (12 + state.combo * 3);
  checkRings(previousDistance);
  audio.update(state.speed, state.throttle, state.storm);

  if (state.fuel <= 0) {
    state.throttle = 0.12;
    state.message = "Fuel empty · glide for Coral Strip";
    state.messageTimer = 2;
  }
  if (state.hull <= 0) {
    state.result = { score: 0, label: "Airframe too damaged to continue" };
    state.mode = "crashed";
    audio.chime(false);
  } else if (state.distance >= world.runwayDistance) {
    finishFlight();
  }
}

function configureShot() {
  if (!shot) return;
  state.mode = "playing";
  state.messageTimer = 0;
  if (shot === "cover") {
    state.mode = "menu";
    state.distance = 430;
    state.x = -0.08;
    state.altitude = 760;
    state.speed = 132;
    state.roll = -7;
    state.pitch = 3;
    state.score = 8450;
    state.ringsPassed = 2;
    world.rings[0].passed = true;
    world.rings[1].passed = true;
  } else if (shot === "rings") {
    const ring = world.rings[2];
    state.distance = ring.distance - 650;
    state.x = ring.x - 0.08;
    state.altitude = ring.altitude + 28;
    state.speed = 141;
    state.roll = 11;
    state.pitch = 4;
    state.score = 12650;
    state.combo = 4;
    state.ringsPassed = 2;
    world.rings[0].passed = true;
    world.rings[1].passed = true;
    state.message = "Ring 3 ahead · combo ×4";
    state.messageTimer = 99;
  } else if (shot === "storm") {
    missionIndex = 1;
    world = createWorld(1, 20261321);
    const storm = world.storms[1] || world.storms[0];
    state.distance = storm.distance - 620;
    state.x = storm.x + 0.22;
    state.altitude = 910;
    state.speed = 126;
    state.roll = -18;
    state.pitch = -4;
    state.storm = 0.72;
    state.score = 18900;
    state.combo = 5;
    state.ringsPassed = 4;
    world.rings.slice(0, 4).forEach((ring) => { ring.passed = true; });
    state.camera = "cockpit";
  } else if (shot === "landing") {
    state.distance = world.runwayDistance - 850;
    state.x = 0;
    state.altitude = 245;
    state.speed = 96;
    state.throttle = 0.34;
    state.roll = 4;
    state.pitch = -5;
    state.score = 24800;
    state.combo = 7;
    state.ringsPassed = world.rings.length - 1;
    world.rings.slice(0, -1).forEach((ring) => { ring.passed = true; });
    state.message = "Final approach · runway in sight";
    state.messageTimer = 99;
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === "enter" && state.mode !== "playing") startFlight();
  if (key === "p" && state.mode === "playing") state.mode = "paused";
  else if (key === "p" && state.mode === "paused") state.mode = "playing";
  if (key === "r") { reset(missionIndex, false); state.mode = "playing"; audio.start(); }
  if (key === "c") state.camera = state.camera === "chase" ? "cockpit" : "chase";
  if (key === "m") reset((missionIndex + 1) % MISSIONS.length, true);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
function updatePointer(event) {
  const rect = canvas.getBoundingClientRect();
  pointer = {
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    active: true,
  };
}
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  canvas.setPointerCapture?.(event.pointerId);
  updatePointer(event);
  if (state.mode !== "playing") startFlight();
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse" || event.buttons > 0) updatePointer(event);
});
canvas.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "mouse") pointer.active = false;
});
window.addEventListener("deviceorientation", (event) => {
  if (event.beta === null || event.gamma === null) return;
  if (tilt.baseBeta === null) tilt.baseBeta = event.beta;
  tilt = { ...tilt, active: true, beta: event.beta, gamma: event.gamma };
});
canvas.addEventListener("pointercancel", () => { pointer.active = false; });
canvas.addEventListener("pointerleave", () => { pointer.active = false; });

configureShot();

function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  if (!shot) update(dt, now / 1000);
  renderFlight(ctx, state, world, shot ? 18.4 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
