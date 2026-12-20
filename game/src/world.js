import { MISSIONS, clamp, seededRandom } from "./config.js";

export function createWorld(missionIndex = 0, seed = 20261220) {
  const mission = MISSIONS[missionIndex];
  const random = seededRandom(seed + missionIndex * 7919);
  const rings = Array.from({ length: mission.rings }, (_, index) => ({
    id: index + 1,
    distance: 620 + index * ((mission.distance - 1500) / mission.rings) + random() * 180,
    x: clamp(Math.sin(index * 1.37 + missionIndex) * 0.58 + (random() - 0.5) * 0.22, -0.78, 0.78),
    altitude: 620 + Math.sin(index * 0.9) * 210 + random() * 150,
    radius: 118 - missionIndex * 8,
    passed: null,
  }));
  const islands = Array.from({ length: 34 }, (_, index) => ({
    distance: index * 310 + random() * 190,
    side: index % 2 === 0 ? -1 : 1,
    offset: 0.72 + random() * 1.45,
    width: 150 + random() * 330,
    height: 34 + random() * 96,
    hue: random(),
    palms: 2 + Math.floor(random() * 6),
  }));
  const clouds = Array.from({ length: 42 }, () => ({
    distance: random() * mission.distance,
    x: (random() - 0.5) * 3.4,
    altitude: 760 + random() * 850,
    scale: 0.55 + random() * 1.5,
    shade: random(),
  }));
  const storms = Array.from({ length: Math.round(3 + mission.storm * 7) }, (_, index) => ({
    distance: 1050 + index * (mission.distance / (4 + mission.storm * 6)) + random() * 420,
    x: (random() - 0.5) * 1.7,
    radius: 210 + random() * 190,
    strength: 0.35 + mission.storm * (0.45 + random() * 0.55),
  }));
  return { mission, rings, islands, clouds, storms, runwayDistance: mission.distance };
}

export function nextRing(world, distance) {
  return world.rings.find((ring) => ring.passed === null && ring.distance >= distance - 30) || null;
}

export function stormAt(world, distance, x) {
  return world.storms.reduce((total, storm) => {
    const along = Math.abs(storm.distance - distance) / storm.radius;
    const across = Math.abs(storm.x - x) * 1.25;
    const influence = clamp(1 - Math.hypot(along, across), 0, 1);
    return total + influence * storm.strength;
  }, 0);
}

export function landingGrade({ lateral, altitude, speed, verticalSpeed }) {
  const alignment = clamp(1 - Math.abs(lateral) / 0.72, 0, 1);
  const height = clamp(1 - Math.abs(altitude - 90) / 260, 0, 1);
  const pace = clamp(1 - Math.abs(speed - 92) / 95, 0, 1);
  const softness = clamp(1 - Math.abs(verticalSpeed) / 34, 0, 1);
  const score = Math.round((alignment * 0.34 + height * 0.24 + pace * 0.22 + softness * 0.2) * 100);
  const label = score >= 92 ? "Butter landing" : score >= 78 ? "Clean arrival" : score >= 58 ? "Firm but safe" : score >= 38 ? "Rough touchdown" : "Runway excursion";
  return { score, label, safe: score >= 38 };
}
