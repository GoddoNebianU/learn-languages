export const LENGTH_MAX_LANGUAGE = 20;
export const LENGTH_MIN_LANGUAGE = 1;

export const LENGTH_MAX_TRANSLATOR_TEXT = 1000;
export const LENGTH_MIN_TRANSLATOR_TEXT = 1;

export const LENGTH_MIN_PASSWORD = 8;

export const LENGTH_MAX_DISPLAY_NAME = 50;
export const LENGTH_MAX_BIO = 200;
export const LENGTH_MAX_IMAGE_URL = 500;

/** TTS 音色。 */
export type TtsVoice = "male" | "female";
export const DEFAULT_TTS_VOICE: TtsVoice = "female";
