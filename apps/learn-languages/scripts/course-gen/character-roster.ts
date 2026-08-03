/**
 * 课程级角色名册——视觉"圣经"，为每个具名说话人赋予一个稳定的、
 * 文化真实的外貌，贯穿所有课时。
 *
 * 为什么需要这个
 *   FLUX 自身无法跨课时保持角色一致性。如果第 3 课把 Ali 描述为
 *   "a young Chinese man"，而第 15 课把他描述为 "a man in a shirt"，
 *   渲染出来的两个 Ali 会毫无关联。通过预先为每个角色生成唯一一条
 *   外貌描述，并在每个插图 prompt 中复用完全相同的字符串，同一角色
 *   无论出现在哪里都会渲染得相似——同时对话的角色表始终是显式的
 *   （正确的性别、正确的人数），这是"角色必须与内容匹配"这一核心
 *   要求的保障。
 *
 * 生命周期
 *   - 缓存在 `src/data/courses/{slug}/character-roster.json`。
 *   - 每门课程构建一次：扫描每课的 dialogue 行 + article 旁白，按
 *     名字去重说话人，向 DeepSeek 请求每个角色一句外貌描述（一次
 *     批量 JSON 调用）。
 *   - 幂等：已有文件原样加载。`--regen-roster` 强制重建，这是调用
 *     方唯一需要的开关。
 *
 * SRP：只关心名册结构、名册发现和名册持久化。
 * 不关心插图 prompt 或图片生成。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { callDeepSeek, stripMarkdownJson } from "../shared/llm-client";
import { loadManifest } from "./manifest";
import type { LessonFile } from "./course-types";

// ============================================
// 类型
// ============================================

export type CharacterGender = "male" | "female";

export interface RosterEntry {
  /** 目标语言中的说话人名字，如 "ئەلى"。 */
  name: string;
  gender: CharacterGender;
  /**
   * 一句英文视觉描述，涵盖年龄段、发型发色和标志性服饰。对课程的
   * 语言社群具有文化真实性。此字符串被原样插入图片 prompt。
   */
  appearance: string;
}

/**
 * 以说话人名字（目标语言字符串）为键的映射。迭代顺序为插入顺序——
 * 给定相同输入课时，跨运行结果稳定。
 */
export type CharacterRoster = Record<string, RosterEntry>;

// ============================================
// 持久化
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
// 说话人发现
// ============================================

/**
 * 带样本台词的说话人，用于外貌生成 prompt。样本台词刻意不持久化到
 * 名册——它们只在构建时需要，为 DeepSeek 提供每个角色的性格/上下文。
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
 * 遍历课程中的每课并收集唯一的说话人。
 *
 * 具名角色来自 `dialogue.lines[].speaker`——这是唯一把名字和性别关联
 * 的地方。`article` 旁白有性别但没有名字，所以这里不注册旁白；如果
 * 旁白在某课中也是对话说话人，会通过那行被收集到。
 *
 * 说话人按名字去重。性别以首次出现为准；样本台词有上限，以保持
 * DeepSeek prompt 有界。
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
// 外貌生成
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
 * 在一次批量 DeepSeek 调用中为每个说话人生成外貌描述。返回按说话人
 * 名字为键的完整名册。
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
    // 回退到空名册——插图 prompt 降级为仅性别信息。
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
    // 信任课时文件中的行级性别，而非 LLM 的猜测。
    out[key] = { name: ref.name, gender: ref.gender, appearance };
  }

  // 为 DeepSeek 遗漏的说话人补一个最小的仅性别桩，确保下游 prompt
  // 构建器总能命中名册。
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
// 公共编排
// ============================================

export interface EnsureRosterOptions {
  courseDir: string;
  courseLanguage: string;
  learnerLanguage: string;
  /** 即使存在缓存名册文件也强制重建。 */
  regen?: boolean;
}

/**
 * 从缓存加载名册，或在缺失 / `regen` 为 true 时构建（并持久化）。
 * 永不抛异常——失败时返回空名册，让插图管线可以用仅性别回退继续。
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
