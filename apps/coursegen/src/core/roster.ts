/**
 * 课程级角色名册——视觉"圣经",为每个具名说话人赋予一个稳定的、
 * 文化真实的外貌,贯穿所有课时。
 *
 * 为什么需要:FLUX 自身无法跨课时保持角色一致性。通过预先为每个角色
 * 生成唯一一条外貌描述,并在每个插图 prompt 中复用完全相同的字符串,
 * 同一角色无论出现在哪里都会渲染得相似;同时对话的角色表始终是显式
 * 的(正确的性别、正确的人数)。
 *
 * 本模块是纯逻辑:说话人发现、prompt 构建、响应解析。持久化与课程
 * 扫描由 workspace / 服务层完成。
 */
import type { LessonFile } from "@lernu/course/lesson";

type CharacterGender = "male" | "female";

interface RosterEntry {
  /** 目标语言中的说话人名字,如 "ئەلى"。 */
  name: string;
  gender: CharacterGender;
  /** 一句英文视觉描述(年龄段、发型发色、标志性服饰),原样插入图片 prompt。 */
  appearance: string;
}

/** 以说话人名字为键的映射。迭代顺序为插入顺序——跨运行稳定。 */
export type CharacterRoster = Record<string, RosterEntry>;

/** 带样本台词的说话人。样本台词不持久化——只为外貌生成提供上下文。 */
export interface SpeakerWithSamples {
  name: string;
  gender: CharacterGender;
  sampleLines: string[];
}

const MAX_SAMPLES = 3;

/**
 * 从课时文件收集唯一说话人。性别以首次出现为准;样本台词有上限,
 * 保持 LLM prompt 有界。
 */
export function collectSpeakersFromLessons(
  lessons: readonly LessonFile[],
): SpeakerWithSamples[] {
  const agg = new Map<string, SpeakerWithSamples>();
  for (const lesson of lessons) {
    for (const line of lesson.dialogue?.lines ?? []) {
      const name = line.speaker.trim();
      if (!name) continue;
      const existing = agg.get(name);
      if (existing) {
        if (existing.sampleLines.length < MAX_SAMPLES) {
          existing.sampleLines.push(
            line.translation ?? line.sentences.join(" "),
          );
        }
      } else {
        agg.set(name, {
          name,
          gender: line.gender,
          sampleLines: [line.translation ?? line.sentences.join(" ")].slice(
            0,
            MAX_SAMPLES,
          ),
        });
      }
    }
  }
  return [...agg.values()];
}

export function buildRosterPrompt(
  courseLanguage: string,
  learnerLanguage: string,
  speakers: SpeakerWithSamples[],
): string {
  const speakerBlock = speakers
    .map(
      (s, i) =>
        `${i + 1}. Name (in ${courseLanguage}): "${s.name}"
   Gender: ${s.gender}
   Sample dialogue lines (in ${learnerLanguage}, for personality/context only):
   ${s.sampleLines.map((l) => `   - "${l.slice(0, 120)}"`).join("\n")}`,
    )
    .join("\n\n");

  return `You are a casting director for a language-learning textbook set in a ${courseLanguage}-speaking community.

For each character below, write ONE concise English sentence (max 25 words) describing their visual appearance for illustrations. The description MUST include: estimated age band, hair style/length/color, and one distinctive clothing item. Make each character visually distinct from the others (different hair, different clothing color/style). Appearances must be culturally authentic to the ${courseLanguage}-speaking community.

Do NOT mention the character's name or personality — describe only what they LOOK like. Do NOT describe the scene, action, or background.

Characters:
${speakerBlock}

Return a JSON object mapping each character's original name to an object: {"name": <original name>, "gender": <"male"|"female">, "appearance": <one English sentence>}. Return JSON only, no markdown fences, no commentary.`;
}

export function isValidRoster(value: unknown): value is CharacterRoster {
  if (typeof value !== "object" || value === null) return false;
  for (const v of Object.values(value as Record<string, unknown>)) {
    if (typeof v !== "object" || v === null) return false;
    const entry = v as Partial<RosterEntry>;
    if (typeof entry.name !== "string") return false;
    if (entry.gender !== "male" && entry.gender !== "female") return false;
    if (
      typeof entry.appearance !== "string" ||
      entry.appearance.trim().length === 0
    )
      return false;
  }
  return true;
}

/**
 * 解析 LLM 名册响应。信任课时文件中的行级性别,而非 LLM 的猜测;
 * 为遗漏的说话人补最小仅性别桩,确保下游 prompt 构建器总能命中名册。
 */
export function parseRosterResponse(
  raw: string,
  known: SpeakerWithSamples[],
): CharacterRoster {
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
    const appearance =
      typeof v.appearance === "string" ? v.appearance.trim() : "";
    if (!appearance) continue;
    out[key] = { name: ref.name, gender: ref.gender, appearance };
  }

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

export function rosterStats(roster: CharacterRoster): {
  count: number;
  names: string[];
} {
  const names = Object.keys(roster);
  return { count: names.length, names };
}
