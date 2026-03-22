import { initStrudel, evaluate, hush } from '@strudel/web';

let ready;
let currentCode = '';

export const params = {
  speed: 1,
};

export async function initMusic() {
  ready = (async () => {
    await initStrudel();
    await evaluate(`await samples('github:tidalcycles/dirt-samples')`, false);
    await evaluate(`await samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json')`, false);
    // Load Waves stems as samples
    await evaluate(`
      await samples({
        wother: [
          'stems/loops/other1.mp3',
          'stems/loops/other2.mp3',
          'stems/loops/other3.mp3',
          'stems/loops/other4.mp3',
        ],
        wbass: [
          'stems/loops/bass1.mp3',
          'stems/loops/bass2.mp3',
          'stems/loops/bass3.mp3',
          'stems/loops/bass4.mp3',
        ],
      }, window.location.origin + '/')
    `, false);
    console.log('--- Samples loaded ---');
  })();
  return ready;
}

export function getCurrentCode() {
  return currentCode;
}

export function buildCode() {
  const p = params;

  currentCode = `setcps(${(0.55 * p.speed).toFixed(3)})

stack(
  // Swells — different section each cycle
  s("wother:<0 1 2 3>")
    .loopAt(4)
    .gain(0.15)
    .room(0.9)
    .rsize(8)
    .lpf(2000),

  // Granular sparkle — chop count changes each cycle
  s("wother:<0 1 2 3>")
    .loopAt(4)
    .chop("<16 32 48 64>")
    .speed("<2 2.5 3 1.5>")
    .gain(0.04)
    .hpf(5000)
    .room(0.95)
    .rsize(9)
    .delay(0.7)
    .delaytime("<0.375 0.25 0.5 0.166>")
    .delayfeedback(0.8)
    .pan(rand),

  // Infinite pad
  s("wother:0")
    .loopAt(64)
    .speed(0.12)
    .gain(0.15)
    .room(0.99)
    .rsize(10)
    .lpf(sine.range(200, 800).slow(20))
    .pan(sine.range(0.3, 0.7).slow(14)),

  // Bass — cycles through sections
  s("wbass:<0 1 2 3>")
    .loopAt(4)
    .gain(0.25),

  // Glitch beat
  // Glitch beat — all tonal content stripped out
  s("<[glitch:0 [glitch:5 ~] glitch:3 glitch:2] [glitch:2 glitch:0 [~ glitch:5] glitch:3] [glitch:5 [glitch:3 ~] glitch:0 glitch:2] [glitch:3 glitch:2 glitch:5 [~ glitch:0]]>, noise2:<3 5 1 7>*8")
    .gain("0.5 0.4 0.5 0.4, 0.2 0.06 0.12 0.04 0.18 0.05 0.1 0.04")
    .speed("<1 1.5 0.8 2>")
    .hpf(3000)
    .lpf(12000)
    .crush(12),

  // Speakspell — pitched way down so it becomes texture not tone
  s("~ speakspell:3 ~ speakspell:7")
    .speed("<0.3 0.4 0.2 0.35>")
    .gain(0.25)
    .begin(perlin.range(0, 0.5))
    .end(perlin.range(0.05, 0.15))
    .hpf(2000)
    .delay(0.4)
    .delaytime(0.125)
    .delayfeedback(0.5),

  // Micro noise — pure texture
  s("noise2:1*16")
    .gain("0.2 0 0.1 0 0.18 0 0.08 0 0.2 0 0.12 0 0.18 0 0.06 0")
    .speed(perlin.range(4, 12))
    .hpf(4000)
    .pan(rand)
).punchcard()
.analyze(1)`;

  return currentCode;
}

export async function playMusic() {
  await ready;
  await rebuildPattern();
}

export async function rebuildPattern() {
  const code = buildCode();
  console.log('--- Evaluating pattern ---');
  console.log(code);
  try {
    await evaluate(code);
    console.log('--- Pattern started ---');
  } catch (e) {
    console.error('Strudel error:', e);
  }
}

export function stopMusic() {
  hush();
}
