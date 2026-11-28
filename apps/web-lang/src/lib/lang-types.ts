/**
 * Wire types shared by the dictionary / translator / text-speaker / memorize
 * features.
 *
 * Source of truth is `apps/server/src/modules/languages/domains/**` (DTOs).
 * Keep the mirrored shapes structurally identical.
 */

export interface InflectionChainItem {
  term: string;
  note?: string;
}

export interface InflectionNoteData {
  leadIn: string;
  chain: InflectionChainItem[];
}

export interface DictionaryEntry {
  definition: string;
  example: string;
  exampleTranslation?: string;
  partOfSpeech?: string;
  ipa?: string;
}

/** `TSharedItem` — one dictionary lookup result. */
export interface DictionaryItem {
  standardForm: string;
  entries: DictionaryEntry[];
  inflectionNote?: InflectionNoteData;
}

export interface TranslationResult {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceIpa: string;
  targetIpa: string;
}

/** `TtsOutput` — base64 audio bytes + MIME type. */
export interface TtsOutput {
  audio: string;
  contentType: string;
}

/** `serviceCreateCard` result (cardId is a sibling of success/message). */
export interface CreateCardResult {
  success: boolean;
  message: string;
  cardId?: number;
}
