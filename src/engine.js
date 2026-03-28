// Web Audio step sequencer with polyrhythmic per-track loop lengths

const LOOKAHEAD = 25;          // scheduler interval (ms)
const SCHEDULE_AHEAD = 0.1;    // look-ahead window (seconds)

export class SequencerEngine {
  constructor() {
    this.ctx = null;
    this.tracks = [];
    this.bpm = 80;
    this.currentStep = 0;
    this.nextStepTime = 0;
    this.isPlaying = false;
    this.timerId = null;
    this.stepCount = 0;

    // Callbacks
    this.onStep = null;          // (globalStep) => void
    this.onCycleComplete = null; // () => void — fires every 64 steps

    // Audio nodes
    this.masterGain = null;
    this.reverbLight = null;
    this.reverbHeavy = null;
  }

  async init() {
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    // Synthetic impulse response reverbs
    this.reverbLight = this._createConvolver(1.2, 2.5, 0.3);
    this.reverbHeavy = this._createConvolver(3.0, 1.5, 0.45);
  }

  _createConvolver(duration, decay, wet) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }

    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = wet;
    convolver.connect(wetGain);
    wetGain.connect(this.masterGain);

    return convolver;
  }

  async loadBuffers(stemBuffers) {
    // stemBuffers: { drums: AudioBuffer, bass: AudioBuffer, vocals: AudioBuffer, other: AudioBuffer }
    const defs = [
      { name: 'pulse',   key: 'drums'  },
      { name: 'bass',    key: 'bass'   },
      { name: 'texture', key: 'vocals' },
      { name: 'harmony', key: 'other'  },
    ];

    this.tracks = [];

    for (const def of defs) {
      const buffer = stemBuffers[def.key];
      if (!buffer) continue;

      const sliceDur = buffer.duration / 32;
      const slices = Array.from({ length: 32 }, (_, i) => ({
        start: i * sliceDur,
        duration: sliceDur,
      }));

      this.tracks.push({
        name: def.name,
        buffer,
        slices,
        loopLength: 16,
        reverb: 'dry',
        gated: true,
        steps: Array.from({ length: 16 }, () => ({
          active: false, slice: 0, rate: 1.0, velocity: 0.6,
        })),
      });
    }
  }

  applyPattern(pattern) {
    this.bpm = pattern.bpm || 80;

    for (const td of pattern.tracks) {
      const track = this.tracks.find(t => t.name === td.name);
      if (!track) continue;

      track.loopLength = Math.max(1, Math.min(16, td.loopLength || 16));
      track.reverb = td.reverb || 'dry';
      track.gated = td.gated !== undefined ? td.gated : true;
      track.bank = td.bank || 0;

      // Bank offset: composer uses 0-15, bank shifts to 16-31
      const bankOffset = track.bank * 16;

      // Pad or trim steps to match loopLength
      track.steps = Array.from({ length: track.loopLength }, (_, i) => {
        const s = td.steps[i] || {};
        const localSlice = Math.max(0, Math.min(15, s.slice || 0));
        return {
          active: !!s.active,
          slice: localSlice + bankOffset,
          rate: [0.5, 0.75, 1.0, 1.5, 2.0].includes(s.rate) ? s.rate : 1.0,
          velocity: [0.3, 0.6, 1.0].includes(s.velocity) ? s.velocity : 0.6,
        };
      });
    }
  }

  play() {
    if (this.isPlaying) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    this.isPlaying = true;
    this.currentStep = 0;
    this.stepCount = 0;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this._scheduler();
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  _scheduler() {
    while (this.nextStepTime < this.ctx.currentTime + SCHEDULE_AHEAD) {
      this._scheduleStep(this.currentStep, this.nextStepTime);
      this._advance();
    }
    if (this.isPlaying) {
      this.timerId = setTimeout(() => this._scheduler(), LOOKAHEAD);
    }
  }

  _scheduleStep(globalStep, time) {
    for (const track of this.tracks) {
      const localStep = globalStep % track.loopLength;
      const step = track.steps[localStep];
      if (!step?.active) continue;
      this._playSlice(track, step, time);
    }

    // Visual update synced to actual playback time
    if (this.onStep) {
      const delay = Math.max(0, (time - this.ctx.currentTime) * 1000);
      const s = globalStep;
      setTimeout(() => this.onStep(s), delay);
    }
  }

  _playSlice(track, step, time) {
    const source = this.ctx.createBufferSource();
    source.buffer = track.buffer;
    source.playbackRate.value = step.rate;

    const gain = this.ctx.createGain();
    gain.gain.value = step.velocity;
    source.connect(gain);

    // Reverb routing
    if (track.reverb === 'heavy' && this.reverbHeavy) {
      gain.connect(this.reverbHeavy);
      const dry = this.ctx.createGain();
      dry.gain.value = 0.25;
      gain.connect(dry);
      dry.connect(this.masterGain);
    } else if (track.reverb === 'light' && this.reverbLight) {
      gain.connect(this.reverbLight);
      const dry = this.ctx.createGain();
      dry.gain.value = 0.55;
      gain.connect(dry);
      dry.connect(this.masterGain);
    } else {
      gain.connect(this.masterGain);
    }

    const slice = track.slices[step.slice];
    const eighthNote = 60 / this.bpm / 2;

    if (track.gated) {
      // Gated: play for an 8th note — short but not a click
      source.start(time, slice.start, eighthNote);
    } else {
      // Sustained: play the full slice, let it breathe
      source.start(time, slice.start, slice.duration);
    }
  }

  _advance() {
    const stepDur = 60 / this.bpm / 4;
    this.nextStepTime += stepDur;
    this.currentStep++;
    this.stepCount++;

    if (this.stepCount > 0 && this.stepCount % 16 === 0 && this.onCycleComplete) {
      this.onCycleComplete();
    }
  }

  getState() {
    return {
      bpm: this.bpm,
      tracks: this.tracks.map(t => ({
        name: t.name,
        loopLength: t.loopLength,
        reverb: t.reverb,
        gated: t.gated,
        bank: t.bank || 0,
        steps: t.steps.slice(0, t.loopLength).map(s => ({
          ...s,
          slice: s.slice % 16,  // return local slice index to composer
        })),
      })),
    };
  }
}
