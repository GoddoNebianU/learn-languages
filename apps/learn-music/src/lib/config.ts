import { getFreqOfKey } from "./piano";

// === Piano key range ===
export const MIN_KEY_INDEX = 15; // C2->B6 只支持Cn1到Bn2，n2>n1
export const MAX_KEY_INDEX = 74;

export const MIN_FREQ = getFreqOfKey(MIN_KEY_INDEX - 1);
export const MAX_FREQ = getFreqOfKey(MAX_KEY_INDEX + 1);

export const KEY_COUNT = MAX_KEY_INDEX - MIN_KEY_INDEX + 1;
export const WHITE_KEY_COUNT = (KEY_COUNT / 12) * 7;
export const BLACK_KEY_COUNT = (KEY_COUNT / 12) * 5;

export const WHITE_KEY_WIDTH = 24;
export const BLACK_KEY_WIDTH = 18;

// === Canvas dimensions ===
export const CANVAS_WIDTH = WHITE_KEY_COUNT * WHITE_KEY_WIDTH;
export const CANVAS_HEIGHT = 380;

// === Audio file pitch analysis (offline) ===
export const DEFAULT_SONG_URL = "./02.mp3";
export const AUDIO_FILE_FPS = 60;
export const PITCH_DETECTOR_WINDOW = 1024; // pitchy detector input length (samples)
export const MIN_VOLUME_DECIBELS_A = -30;

// === Mic pitch detection (real-time) ===
export const PITCH_SMOOTHING_ATTENUATION_COEFFICIENT = 0.02;
export const PITCH_SMOOTHING_WINDOW = (() => {
  const alpha = PITCH_SMOOTHING_ATTENUATION_COEFFICIENT;
  const t = 1 - alpha;
  const m = 0.05;
  return -Math.round(Math.log((m * t - t + 1) / (m * t)) / Math.log(t));
})();

// === Falling-block visualization ===
export const BLOCK_WHITE_WIDTH_M = 5;
export const BLOCK_BLACK_WIDTH_M = 5;
export const BLOCK_WHITE_WIDTH_A = 15;
export const BLOCK_BLACK_WIDTH_A = 15;

export const BLOCK_LEN_MIN = 5;

export const BLOCK_COLOR_WHITE_M = "gray";
export const BLOCK_COLOR_BLACK_M = "gray";
export const BLOCK_COLOR_WHITE_A = "#ff00ff";
export const BLOCK_COLOR_BLACK_A = "#ff00ff";

export const START_Y_M = 0;
export const START_Y_A = 0;

export const SONG_DELAY_MS = 0;

export const ENABLE_AUDIO = false;

// === Pitch-echo canvas render ===
export const RENDER_FPS = 60; // canvas redraw frame rate
export const LANDSCAPE_BREAKPOINT_PX = 768; // below this width in portrait, hint to rotate

// === Pitch-practice UI ===
export const REVEAL_DELAY_MS = 1500; // delay before revealing the answer
export const ACCURACY_EMA_ALPHA = 0.07; // exponential moving average coefficient for accuracy

// === Pitch-practice audio synthesis ===
export const PRACTICE_ADSR_ATTACK = 0.01;
export const PRACTICE_ADSR_DECAY = 0.15;
export const PRACTICE_ADSR_SUSTAIN_LEVEL = 0.3;
export const PRACTICE_ADSR_RELEASE = 0.1;
export const PRACTICE_RANGE_TOTAL_MS = 2500; // total duration of "play all notes in range" sequence
export const PRACTICE_INTERVAL_MS = 250; // gap between root/target notes
export const PRACTICE_PLAY_MS = 400; // duration of each root/target note

// === Recorder playback ===
export const RECORDER_NOTE_DURATION_MS = 450;
export const RECORDER_NOTE_GAP_MS = 80;
export const RECORDER_PEAK_GAIN = 0.35;
export const RECORDER_ATTACK_S = 0.04;
export const RECORDER_RELEASE_RAMP_S = 0.06;
