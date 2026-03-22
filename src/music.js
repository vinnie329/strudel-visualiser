import { initStrudel, evaluate, hush } from '@strudel/web';
import { buildSequencerCode } from './sequencer.js';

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
        wvox: [
          'stems/loops/vocals1.mp3',
          'stems/loops/vocals2.mp3',
          'stems/loops/vocals3.mp3',
          'stems/loops/vocals4.mp3',
        ],
        wdrums: [
          'stems/loops/drums1.mp3',
          'stems/loops/drums2.mp3',
          'stems/loops/drums3.mp3',
          'stems/loops/drums4.mp3',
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
  const seqCode = buildSequencerCode();

  if (!seqCode) {
    currentCode = `// No steps active — click cells in the sequencer`;
    return currentCode;
  }

  currentCode = `setcps(${(0.55 * p.speed).toFixed(3)})

stack(
${seqCode}
).punchcard()
.analyze(1)`;

  return currentCode;
}

let playing = false;

export function isPlaying() {
  return playing;
}

export async function playMusic() {
  await ready;
  playing = true;
  await rebuildPattern();
}

export async function rebuildPattern() {
  const code = buildCode();
  if (code.startsWith('//')) return; // no steps active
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
  playing = false;
  hush();
}

export async function previewSound(sound, loopAt, gain) {
  await ready;
  const loopCode = loopAt ? `.loopAt(${loopAt})` : '';
  const code = `s("${sound}")${loopCode}.gain(${gain}).clip(1)`;
  try {
    await evaluate(code);
    // Stop after a brief preview
    setTimeout(() => {
      if (!playing) hush();
    }, 1500);
  } catch (e) {
    console.error('Preview error:', e);
  }
}
