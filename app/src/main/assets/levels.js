/*
  levels.js
  ----------
  300 levels PROCEDURALLY generated (no need to hand-author each one).
  A seeded PRNG makes every level deterministic (same seed -> same layout every time),
  while difficulty (enemy crowd size, gate counts, lane count, obstacle density)
  scales smoothly with level number.
*/

const TOTAL_LEVELS = 300;

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateLevel(levelNum) {
  const rng = mulberry32(levelNum * 7919 + 13);
  const difficulty = Math.min(1, levelNum / TOTAL_LEVELS); // 0..1

  const laneCount = 3; // fixed 3-lane runner, like the reference game
  const segmentCount = 6 + Math.floor(difficulty * 10) + Math.floor(rng() * 3);

  const segments = [];
  for (let i = 0; i < segmentCount; i++) {
    const r = rng();
    if (r < 0.35) {
      const kind = rng() < 0.5 ? 'mult' : 'add';
      const value = kind === 'mult'
        ? [2, 2, 3, 3, 4][Math.floor(rng() * 5)]
        : Math.floor(10 + rng() * 40 * (0.5 + difficulty));
      segments.push({
        type: 'multiply',
        kind, value,
        lane: Math.floor(rng() * laneCount)
      });
    } else if (r < 0.65) {
      segments.push({
        type: 'enemyWave',
        count: Math.floor(5 + rng() * 25 * (0.4 + difficulty)),
        lane: Math.floor(rng() * laneCount)
      });
    } else if (r < 0.85) {
      segments.push({
        type: 'gap',
        safeLane: Math.floor(rng() * laneCount)
      });
    } else {
      segments.push({
        type: 'multiply',
        kind: 'mult',
        value: [2, 3][Math.floor(rng() * 2)],
        lane: Math.floor(rng() * laneCount)
      });
    }
  }

  const startingCrowd = 5 + Math.floor(rng() * 3);
  const bossCrowd = Math.floor(
    (25 + levelNum * 1.8) * (0.85 + rng() * 0.3)
  );

  return {
    levelNum,
    laneCount,
    segments,
    startingCrowd,
    bossCrowd,
    speed: 3.2 + difficulty * 2.4
  };
}

const ALL_LEVELS_META = Array.from({ length: TOTAL_LEVELS }, (_, i) => ({ levelNum: i + 1 }));
