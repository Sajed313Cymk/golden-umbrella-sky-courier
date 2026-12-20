export const VIEW = Object.freeze({ width: 1280, height: 720, horizon: 318 });

export const MISSIONS = Object.freeze([
  {
    name: "Sortie 1 · Lantern Mail",
    cargo: "Island mail",
    distance: 5200,
    rings: 7,
    storm: 0.18,
    reward: 1200,
    briefing: "Thread the lantern rings and land on Coral Strip.",
  },
  {
    name: "Sortie 2 · Medicine Run",
    cargo: "Cold-chain medicine",
    distance: 6800,
    rings: 9,
    storm: 0.42,
    reward: 1900,
    briefing: "Cross the squall line without shaking the cargo loose.",
  },
  {
    name: "Sortie 3 · Umbrella Dawn",
    cargo: "Rescue beacon",
    distance: 8200,
    rings: 11,
    storm: 0.62,
    reward: 2800,
    briefing: "Ride the golden dawn, clear every gate, grease the landing.",
  },
]);

export const PALETTE = Object.freeze({
  ink: "#07111f",
  panel: "rgba(5, 18, 32, 0.72)",
  panelLine: "rgba(255, 209, 102, 0.55)",
  gold: "#ffd166",
  amber: "#ff9f43",
  mint: "#7dffcb",
  cyan: "#69d7ff",
  coral: "#ff6b6b",
  cream: "#fff7df",
});

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapHeading = (degrees) => ((degrees % 360) + 360) % 360;

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
