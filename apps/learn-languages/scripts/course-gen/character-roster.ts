/**
 * Per-course character roster — the visual "bible" that gives every named
 * speaker a stable, culturally authentic appearance across all lessons.
 *
 * WHY THIS EXISTS
 *   FLUX cannot keep a character consistent across lessons on its own. If
 *   lesson 3 describes Ali as "a young Chinese man" and lesson 15 describes
 *   him as "a man in a shirt", the rendered Alis will look unrelated. By
 *   generating ONE appearance description per character up front and reusing
 *   the exact same string in every illustration prompt, the same character
 *   renders similarly wherever they appear — and the cast of a dialogue is
 *   always explicit (right genders, right headcount), which is the core
 *   "characters must match the content" requirement.
 *
 * LIFECYCLE
 *   - Cached at `src/data/courses/{slug}/character-roster.json`.
 *   - Built once per course: scan every lesson's dialogue lines + article
 *     narrator, dedupe speakers by name, ask DeepSeek for one appearance
 *     sentence per character (a single batched JSON call).
 *   - Idempotent: existing file is loaded as-is. `--regen-roster` forces a
 *     rebuild, which is the only knob callers need.
 *
 * SRP: knows about roster shape, roster discovery, and roster persistence.
 * Knows nothing about illustration prompts or image generation.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { callDeepSeek, stripMarkdownJson } from "../shared/llm-client";
import { loadManifest } from "./manifest";
import type { LessonFile } from "./course-types";

// ============================================
// Types
// ============================================

export type CharacterGender = "male" | "female";

export interface RosterEntry {
  /** Speaker name in the target language, e.g. "ئەلى". */
  name: string;
  gender: CharacterGender;
  /**
   * One-sentence English visual description covering age band, hair, and
   * distinctive clothing. Culturally authentic to the course's language
   * community. This string is interpolated verbatim into image prompts.
   */
  appearance: string;
}

/**
 * Map keyed by speaker name (target-language string). Iteration order is
 * insertion order — stable across runs given the same input lessons.
 */
export type CharacterRoster = Record<string, RosterEntry>;

// ============================================
// Persistence
// ============================================

export function rosterPath(courseDir: string): string {
  return join(courseDir, "character-roster.json");
}

export function loadRoster(courseDir: string): CharacterRoster | null {
  const path = rosterPath(courseDir);
  if (!existsSync(path)) return null;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8")) as CharacterRoster;
    if (!isValidRoster(raw)) return null;
    return raw;
  } catch {
    return null;
  }
}

function saveRoster(courseDir: string, roster: CharacterRoster): void {
  writeFileSync(rosterPath(courseDir), JSON.stringify(roster, null, 2) + "\n", "utf8");
}

function isValidRoster(value: unknown): value is CharacterRoster {
  if (typeof value !== "object" || value === null) return false;
  for (const v of Object.values(value as Record<string, unknown>)) {
    if (typeof v !== "object" || v === null) return false;
    const entry = v as Partial<RosterEntry>;
    if (typeof entry.name !== "string") return false;
    if (entry.gender !== "male" && entry.gender !== "female") return false;
    if (typeof entry.appearance !== "string" || entry.appearance.trim().length === 0) return false;
  }
  return true;
}

// ============================================
// Speaker discovery
// ============================================

/**
 * Speaker with samples for the appearance-generation prompt. The samples are
 * deliberately NOT persisted in the roster — they're only needed at build
 * time to give DeepSeek personality/context for each character.
 */
export interface SpeakerWithSamples {
  name: string;
  gender: CharacterGender;
  sampleLines: string[];
}

function lessonFromPath(path: string): LessonFile | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as LessonFile;
  } catch {
    return null;
  }
}

/**
 * Walk every lesson in the course and collect unique speakers.
 *
 * Named characters come from `dialogue.lines[].speaker` — that's the only
 * place a name is attached to a gender. The `article` narrator has a gender
 * but no name, so we don't register the narrator here; if the narrator is
 * also a dialogue speaker in some lesson, they'll be picked up via that line.
 *
 * Speakers are deduped by name. First-seen wins for the gender; sample lines
 * are capped so the DeepSeek prompt stays bounded.
 */
export function collectSpeakers(courseDir: string): SpeakerWithSamples[] {
  const manifest = loadManifest(courseDir);
  const agg = new Map<string, SpeakerWithSamples>();
  const MAX_SAMPLES = 3;

  for (const lessonPath of manifest.values()) {
    const lesson = lessonFromPath(lessonPath);
    if (!lesson) continue;

    for (const line of lesson.dialogue?.lines ?? []) {
      const name = line.speaker.trim();
      if (!name) continue;
      const existing = agg.get(name);
      if (existing) {
        if (existing.sampleLines.length < MAX_SAMPLES) {
          existing.sampleLines.push(line.translation ?? line.sentences.join(" "));
        }
      } else {
        agg.set(name, {
          name,
          gender: line.gender,
          sampleLines: [line.translation ?? line.sentences.join(" ")].slice(0, MAX_SAMPLES),
        });
      }
    }
  }

  return [...agg.values()];
}

// ============================================
// Appearance generation
// ============================================

function buildRosterPrompt(
  courseLanguage: string,
  learnerLanguage: string,
  speakers: SpeakerWithSamples[]
): string {
  const speakerBlock = speakers
    .map(
      (s, i) =>
        `${i + 1}. Name (in ${courseLanguage}): "${s.name}"
   Gender: ${s.gender}
   Sample dialogue lines (in ${learnerLanguage}, for personality/context only):
   ${s.sampleLines.map((l) => `   - "${l.slice(0, 120)}"`).join("\n")}`
    )
    .join("\n\n");

  return `You are a casting director for a language-learning textbook set in a ${courseLanguage}-speaking community.

For each character below, write ONE concise English sentence (max 25 words) describing their visual appearance for illustrations. The description MUST include: estimated age band, hair style/length/color, and one distinctive clothing item. Make each character visually distinct from the others (different hair, different clothing color/style). Appearances must be culturally authentic to the ${courseLanguage}-speaking community.

Do NOT mention the character's name or personality — describe only what they LOOK like. Do NOT describe the scene, action, or background.

Characters:
${speakerBlock}

Return a JSON object mapping each character's original name to an object: {"name": <original name>, "gender": <"male"|"female">, "appearance": <one English sentence>}. Return JSON only, no markdown fences, no commentary.`;
}

/**
 * Generate appearance descriptions for every speaker in one batched DeepSeek
 * call. Returns a complete roster keyed by speaker name.
 */
export async function buildRoster(
  courseDir: string,
  courseLanguage: string,
  learnerLanguage: string
): Promise<CharacterRoster> {
  const speakers = collectSpeakers(courseDir);

  if (speakers.length === 0) {
    return {};
  }

  const { content } = await callDeepSeek(
    [
      {
        role: "system",
        content:
          "You are a casting director for educational illustrations. Reply with a single JSON object only.",
      },
      {
        role: "user",
        content: buildRosterPrompt(courseLanguage, learnerLanguage, speakers),
      },
    ],
    { temperature: 0.4, jsonMode: true }
  );

  const parsed = parseRosterResponse(stripMarkdownJson(content), speakers);
  saveRoster(courseDir, parsed);
  return parsed;
}

function parseRosterResponse(raw: string, known: SpeakerWithSamples[]): CharacterRoster {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    // Fall back to an empty roster — illustration prompts degrade to gender-only.
    return {};
  }
  if (typeof obj !== "object" || obj === null) return {};

  const byName = new Map(known.map((s) => [s.name, s]));
  const out: CharacterRoster = {};
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    const ref = byName.get(key);
    if (!ref || typeof val !== "object" || val === null) continue;
    const v = val as Partial<RosterEntry>;
    const appearance = typeof v.appearance === "string" ? v.appearance.trim() : "";
    if (!appearance) continue;
    // Trust the line-level gender from the lesson file over the LLM's guess.
    out[key] = { name: ref.name, gender: ref.gender, appearance };
  }

  // Backfill any speakers DeepSeek skipped with a minimal gender-only stub so
  // downstream prompt builders always find a roster hit.
  for (const s of known) {
    if (!out[s.name]) {
      out[s.name] = {
        name: s.name,
        gender: s.gender,
        appearance:
          s.gender === "female"
            ? `a young woman with culturally authentic clothing and hairstyle`
            : `a young man with culturally authentic clothing and hairstyle`,
      };
    }
  }
  return out;
}

// ============================================
// Public orchestration
// ============================================

export interface EnsureRosterOptions {
  courseDir: string;
  courseLanguage: string;
  learnerLanguage: string;
  /** Force rebuild even if a cached roster file exists. */
  regen?: boolean;
}

/**
 * Load the roster from cache, or build (and persist) it when missing / when
 * `regen` is true. Never throws — returns an empty roster on failure so the
 * illustration pipeline can proceed with gender-only fallbacks.
 */
export async function ensureRoster(opts: EnsureRosterOptions): Promise<CharacterRoster> {
  const { courseDir, courseLanguage, learnerLanguage, regen } = opts;
  if (!regen) {
    const cached = loadRoster(courseDir);
    if (cached) return cached;
  }
  try {
    return await buildRoster(courseDir, courseLanguage, learnerLanguage);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[roster] build failed (${msg}); continuing with empty roster`);
    return {};
  }
}

export function rosterStats(roster: CharacterRoster): { count: number; names: string[] } {
  const names = Object.keys(roster);
  return { count: names.length, names };
}
