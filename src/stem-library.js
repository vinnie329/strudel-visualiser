/**
 * Stem Library — defines available songs and their stem configurations.
 *
 * Each song specifies:
 *  - id:       unique key used for sample registration and file paths
 *  - title:    display name
 *  - artist:   display artist
 *  - bpm:      original tempo (used to set default speed)
 *  - stemPath: folder under public/ where the MP3 loops live
 *  - stems:    array of stem definitions (maps to sequencer rows)
 *  - extras:   optional extra rows (built-in samples, not file-based)
 */

const library = [
  {
    id: 'waves',
    title: 'Waves',
    artist: 'Kanye West',
    bpm: 130,
    stemPath: 'stems/waves',
    stems: [
      {
        name: 'other',
        sampleKey: 'wother',
        files: ['other1.mp3', 'other2.mp3', 'other3.mp3', 'other4.mp3'],
        loopAt: 4,
        gain: 0.7,
      },
      {
        name: 'vox',
        sampleKey: 'wvox',
        files: ['vocals1.mp3', 'vocals2.mp3', 'vocals3.mp3', 'vocals4.mp3'],
        loopAt: 4,
        gain: 0.4,
      },
      {
        name: 'drums',
        sampleKey: 'wdrums',
        files: ['drums1.mp3', 'drums2.mp3', 'drums3.mp3', 'drums4.mp3'],
        loopAt: 4,
        gain: 0.5,
      },
      {
        name: 'bass',
        sampleKey: 'wbass',
        files: ['bass1.mp3', 'bass2.mp3', 'bass3.mp3', 'bass4.mp3'],
        loopAt: 4,
        gain: 0.4,
      },
    ],
    extras: [
      { name: 'glitch', sound: 'glitch:0', loopAt: null, gain: 0.5 },
      { name: 'click', sound: 'noise2:3', loopAt: null, gain: 0.3 },
    ],
  },
];

let currentSongId = library[0].id;

export function getLibrary() {
  return library;
}

export function getCurrentSong() {
  return library.find(s => s.id === currentSongId) || library[0];
}

export function setCurrentSongId(id) {
  const song = library.find(s => s.id === id);
  if (song) currentSongId = id;
  return song;
}

/**
 * Build the Strudel `samples()` config object for a song,
 * plus the base URL to load from.
 */
export function buildSamplesConfig(song) {
  const config = {};
  for (const stem of song.stems) {
    config[stem.sampleKey] = stem.files.map(f => `${song.stemPath}/${f}`);
  }
  return config;
}

/**
 * Build sequencer row definitions from a song.
 */
export function buildRowsFromSong(song) {
  const STEPS = 16;
  const rows = [];

  for (const stem of song.stems) {
    rows.push({
      name: stem.name,
      sound: `${stem.sampleKey}:0`,
      steps: Array(STEPS).fill(false),
      loopAt: stem.loopAt,
      gain: stem.gain,
    });
  }

  if (song.extras) {
    for (const extra of song.extras) {
      rows.push({
        name: extra.name,
        sound: extra.sound,
        steps: Array(STEPS).fill(false),
        loopAt: extra.loopAt,
        gain: extra.gain,
      });
    }
  }

  return rows;
}
