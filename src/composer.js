// Algorithmic composer — sparse polyrhythmic patterns
// Two banks (0-15, 16-31). Bank shifts are a mutation type.

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weighted(options) {
  const total = options.reduce((s, o) => s + o[1], 0);
  let r = Math.random() * total;
  for (const [val, w] of options) {
    r -= w;
    if (r <= 0) return val;
  }
  return options[options.length - 1][0];
}

function pickN(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(n, arr.length));
}

function range(n) {
  return Array.from({ length: n }, (_, i) => i);
}

// ---- Track configs ----

const TRACK_CONFIGS = {
  pulse: {
    loopLengths: [11, 12, 13],
    density: [3, 4, 5],
    reverb: 'dry',
    gated: true,
    beatBias: [0, 3, 4, 6, 8, 10, 12],
  },
  bass: {
    loopLengths: [14, 15, 16],
    density: [2, 3, 4],
    reverb: 'light',
    gated: false,
    beatBias: [0, 4, 8, 12],
  },
  texture: {
    loopLengths: [5, 7, 9],
    density: [1, 2, 3],
    reverb: 'heavy',
    gated: false,
    beatBias: null,
  },
  harmony: {
    loopLengths: [13, 14, 15],
    density: [3, 4, 5],
    reverb: 'light',
    gated: false,
    beatBias: null,
  },
};

// ---- Generate a track ----

function generateTrack(name) {
  const cfg = TRACK_CONFIGS[name];
  const loopLength = pick(cfg.loopLengths);
  const activeCount = pick(cfg.density);

  let candidates = range(loopLength);
  if (cfg.beatBias) {
    const biased = cfg.beatBias.filter(b => b < loopLength);
    const fromBias = pickN(biased, Math.ceil(activeCount * 0.6));
    const remaining = candidates.filter(c => !fromBias.includes(c));
    const fromRandom = pickN(remaining, activeCount - fromBias.length);
    candidates = [...new Set([...fromBias, ...fromRandom])];
  } else {
    candidates = pickN(candidates, activeCount);
  }

  const activeSet = new Set(candidates);

  const steps = Array.from({ length: loopLength }, (_, i) => {
    if (activeSet.has(i)) {
      return {
        active: true,
        slice: Math.floor(Math.random() * 16),
        rate: weighted([[1.0, 5], [0.75, 2], [0.5, 1], [1.5, 2], [2.0, 1]]),
        velocity: weighted([[0.6, 4], [0.3, 3], [1.0, 2]]),
      };
    }
    return { active: false, slice: 0, rate: 1.0, velocity: 0.6 };
  });

  return {
    name,
    loopLength,
    reverb: cfg.reverb,
    gated: cfg.gated,
    bank: 0,
    steps,
  };
}

// ---- Compose ----

export function compose() {
  const bpm = 70 + Math.floor(Math.random() * 21);

  return {
    bpm,
    tracks: [
      generateTrack('pulse'),
      generateTrack('bass'),
      generateTrack('texture'),
      generateTrack('harmony'),
    ],
    reasoning: pick(INITIAL_REASONS),
  };
}

// ---- Mutation ----

export function mutate(state) {
  const s = JSON.parse(JSON.stringify(state));
  const count = weighted([[1, 4], [2, 3], [3, 1]]);
  const reasons = [];

  for (let i = 0; i < count; i++) {
    const action = weighted([
      ['toggle', 5],
      ['slice', 3],
      ['rate', 2],
      ['velocity', 2],
      ['loopLength', 1],
      ['bankShift', 2],
    ]);

    const track = pick(s.tracks);
    const stepIdx = Math.floor(Math.random() * track.loopLength);
    const step = track.steps[stepIdx];

    switch (action) {
      case 'toggle':
        step.active = !step.active;
        if (step.active) {
          step.slice = Math.floor(Math.random() * 16);
          step.rate = weighted([[1.0, 5], [0.75, 2], [0.5, 1], [1.5, 2], [2.0, 1]]);
          step.velocity = weighted([[0.6, 4], [0.3, 3], [1.0, 2]]);
          reasons.push(fmt(pick(TOGGLE_ON_REASONS), track.name, stepIdx));
        } else {
          reasons.push(fmt(pick(TOGGLE_OFF_REASONS), track.name, stepIdx));
        }
        break;

      case 'slice':
        if (step.active) {
          const old = step.slice;
          step.slice = Math.floor(Math.random() * 16);
          reasons.push(fmt(pick(SLICE_REASONS), track.name, old, step.slice));
        }
        break;

      case 'rate':
        if (step.active) {
          step.rate = weighted([[1.0, 5], [0.75, 2], [0.5, 1], [1.5, 2], [2.0, 1]]);
          reasons.push(fmt(pick(RATE_REASONS), track.name, stepIdx, step.rate));
        }
        break;

      case 'velocity':
        if (step.active) {
          step.velocity = pick([0.3, 0.6, 1.0]);
          reasons.push(fmt(pick(VELOCITY_REASONS), track.name, stepIdx));
        }
        break;

      case 'loopLength': {
        const old = track.loopLength;
        const delta = pick([-1, 1]);
        const next = Math.max(4, Math.min(16, old + delta));
        if (next !== old) {
          track.loopLength = next;
          while (track.steps.length < next) {
            track.steps.push({ active: false, slice: 0, rate: 1.0, velocity: 0.6 });
          }
          track.steps = track.steps.slice(0, next);
          reasons.push(fmt(pick(LOOP_REASONS), track.name, old, next));
        }
        break;
      }

      case 'bankShift': {
        const oldBank = track.bank || 0;
        const newBank = oldBank === 0 ? 1 : 0;
        track.bank = newBank;
        reasons.push(fmt(pick(BANK_REASONS), track.name, oldBank === 0 ? 'A' : 'B', newBank === 0 ? 'A' : 'B'));
        break;
      }
    }
  }

  s.reasoning = reasons.filter(Boolean).join('. ') || pick(IDLE_REASONS);
  return s;
}

function fmt(template, ...args) {
  let i = 0;
  return template.replace(/%s/g, () => args[i++] ?? '?');
}

// ---- Reasoning text ----

const INITIAL_REASONS = [
  'beginning sparse — letting the silence define the shape',
  'starting from almost nothing — the grid will fill itself',
  'a few anchor points in the dark — the rest is patience',
  'the machine wakes slowly',
  'minimal seed — polyrhythmic drift will do the rest',
  'placing the first marks carefully',
];

const TOGGLE_ON_REASONS = [
  'introduced a pulse on %s at step %s',
  'the silence at %s step %s needed something',
  'added a ghost to %s',
  'a new point of contact on %s',
];

const TOGGLE_OFF_REASONS = [
  'removed %s at step %s — too much weight',
  'cleared space in %s',
  '%s step %s was unnecessary',
  'thinning %s — density was accumulating',
];

const SLICE_REASONS = [
  'shifted %s from slice %s to %s — new texture',
  '%s exploring different material — slice %s to %s',
  'rotated %s source — %s became %s',
];

const RATE_REASONS = [
  'pitched %s step %s to %sx',
  '%s step %s now at %sx — tonal drift',
  'retuned %s at step %s — %sx',
];

const VELOCITY_REASONS = [
  'adjusted weight on %s step %s',
  '%s step %s recalibrated',
  'softened %s at step %s',
];

const LOOP_REASONS = [
  '%s loop shifted from %s to %s — phase realignment',
  'adjusted %s cycle: %s → %s steps',
  '%s orbit changed — %s to %s',
];

const BANK_REASONS = [
  '%s shifted from bank %s to %s — new source material',
  '%s transitioned: bank %s → %s',
  'moved %s to bank %s from %s — the texture needed to change',
];

const IDLE_REASONS = [
  'listening',
  'the pattern is settling',
  'no changes — this moment is correct',
  'holding steady',
  'watching the drift',
];
