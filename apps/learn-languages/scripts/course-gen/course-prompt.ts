import type { Syllabus } from "./course-types";
import { loadProfile, type LanguageProfile } from "./language-profiles";
import type { PromptParts } from "./prompt-parts";

export function lessonFileName(lessonId: string): string {
  return `${lessonId}.json`;
}

const ROLE_DESC: Record<string, string> = {
  intro: "引入新语法点",
  expand: "扩展相关语法点，复习上节课内容",
  synthesis: "综合运用本章已学语法点",
  review: "复习应用本章全部语法点，用真实场景固化",
} as const;

// Memoized per profile slug so byte-identical guidance flows into every
// lesson prompt. Any drift here silently breaks DeepSeek's prefix cache.
const _lessonGuidanceCache = new Map<string, string>();

function profileLessonGuidance(profile: LanguageProfile | null): string {
  if (!profile) return "";
  const cached = _lessonGuidanceCache.get(profile.slug);
  if (cached !== undefined) return cached;

  const parts: string[] = [];
  const critical = profile.learnerDifficulties?.filter(
    (d) => d.severity === "critical" || d.severity === "high",
  );
  if (critical?.length) {
    parts.push(
      `### 学习者高频错误与处方（必须主动规避）\n${critical
        .map((d) => `- ${d.issue}：${d.prescription}`)
        .join("\n")}`,
    );
  }
  if (profile.culturalAuthenticity?.length) {
    parts.push(
      `### 文化真实性（对话场景必须贴近）\n${profile.culturalAuthenticity
        .slice(0, 6)
        .map((c) => `- ${c}`)
        .join("\n")}`,
    );
  }
  if (profile.coreVocabulary) {
    const flat = Object.entries(profile.coreVocabulary)
      .map(([k, v]) => `${k}: ${v.slice(0, 5).join("、")}`)
      .join("\n");
    parts.push(`### 推荐核心词汇来源（按本课词汇域挑选）\n${flat}`);
  }

  const result = parts.length > 0 ? `\n${parts.join("\n\n")}\n` : "";
  _lessonGuidanceCache.set(profile.slug, result);
  return result;
}

function buildPreviousContext(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
): string {
  const lines: string[] = [];
  for (let ci = 0; ci <= chapterIdx; ci++) {
    const ch = syllabus.chapters[ci];
    const maxLi = ci < chapterIdx ? ch.lessons.length : lessonIdx;
    for (let li = 0; li < maxLi; li++) {
      const l = ch.lessons[li];
      lines.push(`  ${l.id} ${l.title}: ${l.grammarPoints.join("、")}`);
    }
  }
  return lines.length > 0
    ? `已学课程及语法点：\n${lines.join("\n")}`
    : "（本课为课程第一课）";
}

/**
 * Build a lesson generation prompt split into a fully cache-stable `system`
 * and a per-lesson `user`. The system contains every course-level constant
 * (role, language requirements, script enforcement, teaching principles,
 * profile guidance, notes, few-shot, generation rules, output format); the
 * user contains only the chapter/lesson/previous-context payload that
 * changes between calls.
 *
 * DeepSeek's disk cache only persists prefixes that are byte-identical
 * across requests. Keeping `system` stable across all 48 lessons of a course
 * means lessons 3+ fully reuse the cached system prefix (~5k tokens),
 * cutting input cost by up to 92% on the cached portion.
 */
export function buildLessonPromptParts(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  fewShot: string | null,
  feedback: string | undefined,
): PromptParts {
  const chapter = syllabus.chapters[chapterIdx];
  const lesson = chapter.lessons[lessonIdx];
  const previous = buildPreviousContext(syllabus, chapterIdx, lessonIdx);
  const lang = syllabus.course.language;
  const learner = syllabus.course.learnerLanguage;
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;
  const principles = syllabus.languageAnalysis.teachingPrinciples;
  const profileGuidance = profileLessonGuidance(loadProfile(lang));
  const notesBlock = syllabus.notes
    ? `\n## 备注（用户要求，必须遵守）\n${syllabus.notes}\n`
    : "";
  const fewShotBlock = fewShot ? `\n${fewShot}\n` : "";

  const system = `你是一位语言教材编写专家，只返回 JSON。

## 语言要求（极其重要）
- 所有用户可见的界面文字（标题、语法讲解）必须完全使用学习者母语（${learner}）。
- 标题禁止使用目标语言（${lang}）文字或双语拼接。
- 课文正文（article、dialogue、vocabulary 的 word/example）使用目标语言（${lang}），翻译使用学习者母语（${learner}）。

## 文字与教学要求（极其重要）
${enforcement}
${principles}${profileGuidance}${notesBlock}${fewShotBlock}
## 课程信息
${syllabus.course.title}（${lang} → ${learner}）
${syllabus.course.description}

## 生成要求
1. title：本课标题，必须完全使用学习者母语（${learner}），遵循该语言的课时编号习惯（如中文"第N课：主题"、英文"Lesson N: Topic"），禁止使用目标语言文字或双语拼接
2. article：8-10 句短文（${lang}），有完整的故事情节或场景描述（不是简单句型罗列），附${learner}翻译，加 "gender": "male" 或 "female"（决定 TTS 朗读音色）
3. dialogue：8-10 行对话，自然流畅，有问答互动和上下文衔接（不是机械句型替换），每行含 speaker、text（${lang}）、translation（${learner}）、gender（按说话人性别填 "male"/"female"，务必与角色性别一致）
4. vocabulary：10-12 个词汇，每个含 word、pronunciation（IPA或罗马音）、translation（${learner}）、partOfSpeech、example（${lang}例句）、exampleTranslation（${learner}翻译）
5. grammar：Markdown 格式语法讲解（使用${learner}），含例句和对比表格，至少 800 字符。后缀范式和术语必须准确，不得自创变体或混入其它语言的近似形式
6. exercises：4 道练习题（2 道选择题 + 2 道填空题），考察本课核心语法点。选项与答案不得出现不存在的词
   - 选择题 type="MULTIPLE_CHOICE"，answer 为选项索引（数字 0-3）
   - 填空题 type="FILL_BLANK"，answer 为答案字符串
7. 角色处理：复习课（role=review）必须综合运用本章全部语法点和词汇；其他角色（intro/expand/synthesis）在对话和练习中复现前面已学的词汇和语法点
8. 对话场景必须具有文化真实性，贴近目标语言社区的真实生活

## 输出格式
返回 JSON：
{
  "title": "本课标题（仅${learner}）",
  "article": { "body": "...", "translation": "...", "gender": "male" },
  "dialogue": { "lines": [{ "speaker": "...", "text": "...", "translation": "...", "gender": "female" }] },
  "vocabulary": { "items": [{ "word": "...", "pronunciation": "...", "translation": "...", "partOfSpeech": "...", "example": "...", "exampleTranslation": "..." }] },
  "grammar": { "body": "..." },
  "exercises": { "questions": [{ "type": "MULTIPLE_CHOICE", "question": "...", "options": ["..."], "answer": 0, "explanation": "..." }] }
}

只返回 JSON，不要任何其他文字。`;

  const user = `## 本章信息
${chapter.title}
目标：${chapter.goal}

## 本课信息
标题：${lesson.title}
角色：${lesson.role}（${ROLE_DESC[lesson.role]}）
语法点：${lesson.grammarPoints.join("、")}
词汇域：${lesson.vocabularyDomain}
对话场景：${lesson.dialogueScene}

## 前置内容
${previous}${feedback ? `\n\n## 上次生成的问题（请逐条修正）\n${feedback}` : ""}`;

  return { system, user };
}
