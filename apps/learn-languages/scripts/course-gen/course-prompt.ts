import type { Syllabus } from "./course-types";
import type { LanguageProfile } from "./languages/types";

/**
 * Prompt construction for lesson generation and critique.
 *
 * Two responsibilities:
 *  1. `buildReferenceBlock(profile)` — turns the Language Profile into an
 *     authoritative GROUND TRUTH block injected into prompts so the LLM relies
 *     on stated facts instead of hallucinating paradigms/terminology.
 *  2. `buildLessonPrompt` / `buildCritiquePrompt` — assemble the full prompt.
 *
 * File names are id-based (l01.json) — filenames are identifiers, not display
 * text, so target-language script never leaks into the filesystem layer.
 */

export function lessonFileName(lessonId: string): string {
  return `${lessonId}.json`;
}

export function buildReferenceBlock(profile: LanguageProfile | null): string {
  if (!profile) return "";
  const { phonology, suffixParadigms, terminology, standardLexicon, forbiddenForms } = profile;

  const lines: string[] = [];
  lines.push("## 该语言的权威语言事实（GROUND TRUTH — 必须严格遵守，不得偏离或自创）");

  // Vowel inventory
  lines.push("### 元音系统（完整，不可增删）");
  lines.push(`前元音（${phonology.vowels.front.length} 个）：${phonology.vowels.front.join("、")}`);
  lines.push(`后元音（${phonology.vowels.back.length} 个）：${phonology.vowels.back.join("、")}`);
  lines.push(`共计 ${phonology.vowels.front.length + phonology.vowels.back.length} 个元音。凡讲授元音的课文必须完整覆盖全部元音，尤其不能遗漏独立前元音 ە。`);

  // Suffix paradigms
  if (suffixParadigms.length > 0) {
    lines.push("\n### 后缀范式（只能用以下形式，禁止发明其他变体）");
    for (const p of suffixParadigms) {
      const forms = p.forms.map((f) => `${f.suffix} (${f.latin}, ${f.env})`).join("；");
      lines.push(`- ${p.name}：${forms}`);
      lines.push(`  规则：${p.rule}`);
    }
  }

  // Terminology
  if (terminology.length > 0) {
    lines.push("\n### 标准术语（必须使用，禁止用俗称/错称）");
    for (const t of terminology) lines.push(`- ${t.concept}：${t.native}（${t.latin}）`);
  }

  // Standard lexicon
  if (standardLexicon.length > 0) {
    lines.push("\n### 标准用词（对应概念必须用这些词，不要用受其他语言影响的变体）");
    for (const w of standardLexicon) lines.push(`- ${w.concept}：${w.native}${w.latin ? `（${w.latin}）` : ""}`);
  }

  // Forbidden forms
  if (forbiddenForms.length > 0) {
    lines.push("\n### 绝对禁止的形式（出现即为错误，必须用右侧替换）");
    for (const f of forbiddenForms) lines.push(`- ❌ ${f.form} → ✅ ${f.useInstead}（${f.reason}）`);
  }

  return lines.join("\n");
}

export function buildLinguisticChecklist(profile: LanguageProfile | null): string {
  if (!profile || profile.accuracyChecklist.length === 0) return "";
  return "### 逐项核对清单（每条都必须通过）\n" + profile.accuracyChecklist.map((c, i) => `${i + 1}. ${c}`).join("\n");
}

function buildPreviousContext(syllabus: Syllabus, chapterIdx: number, lessonIdx: number): string {
  const lines: string[] = [];
  for (let ci = 0; ci <= chapterIdx; ci++) {
    const ch = syllabus.chapters[ci];
    const maxLi = ci < chapterIdx ? ch.lessons.length : lessonIdx;
    for (let li = 0; li < maxLi; li++) {
      const l = ch.lessons[li];
      lines.push(`  ${l.id} ${l.title}: ${l.grammarPoints.join("、")}`);
    }
  }
  return lines.length > 0 ? `已学课程及语法点：\n${lines.join("\n")}` : "（本课为课程第一课）";
}

const ROLE_DESC: Record<string, string> = {
  intro: "引入新语法点",
  expand: "扩展相关语法点，复习上节课内容",
  synthesis: "综合运用本章已学语法点",
  review: "复习应用本章全部语法点，用真实场景固化",
};

export function buildLessonPrompt(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  fewShot: string | null,
  feedback: string | undefined,
  profile: LanguageProfile | null,
): string {
  const chapter = syllabus.chapters[chapterIdx];
  const lesson = chapter.lessons[lessonIdx];
  const previous = buildPreviousContext(syllabus, chapterIdx, lessonIdx);
  const lang = syllabus.course.language;
  const learner = syllabus.course.learnerLanguage;
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;
  const principles = syllabus.languageAnalysis.teachingPrinciples;
  const reference = buildReferenceBlock(profile);

  return `你是一位语言教材编写专家。请根据以下大纲生成一课完整的教材内容。

## 文字与教学要求（极其重要）
${enforcement}
${principles}
${reference}

## 课程信息
${syllabus.course.title}（${lang} → ${learner}）
${syllabus.course.description}

## 本章信息
${chapter.title}
目标：${chapter.goal}

## 本课信息
标题：${lesson.title}
角色：${lesson.role}（${ROLE_DESC[lesson.role]}）
语法点：${lesson.grammarPoints.join("、")}
词汇域：${lesson.vocabularyDomain}
对话场景：${lesson.dialogueScene}

## 前置内容
${previous}
${fewShot ? `\n${fewShot}\n` : ""}
## 生成要求
1. title：本课标题。必须符合"第N课：主题"的中文结构；若含${lang}原文，${lang}部分必须使用上述权威术语，不得出现"绝对禁止的形式"中列出的任何错称
2. article：8-10 句短文（${lang}），有完整的故事情节或场景描述（不是简单句型罗列），附${learner}翻译。在 article 必须加 "gender": "male" 或 "female"（第一人称按叙述者性别，第三人称按主要人物性别或默认 "female"），决定 TTS 朗读音色
3. dialogue：8-10 行对话，自然流畅，有问答互动和上下文衔接（不是机械句型替换），每行含 speaker、text（${lang}）、translation（${learner}）、gender（按说话人性别填 "male" 或 "female"，决定 TTS 朗读音色，务必与角色性别一致）
4. vocabulary：10-12 个词汇，每个含 word、pronunciation（IPA或罗马音，必须与 word 音节一一对应）、translation（${learner}）、partOfSpeech、example（${lang}例句）、exampleTranslation（${learner}翻译）。例句要典型，体现该词的真实用法
5. grammar：Markdown 格式语法讲解，含例句和对比表格，至少 800 字符。涉及后缀范式时只能用权威语言事实中列出的形式；涉及元音时必须覆盖全部元音
6. exercises：4 道练习题（2 道选择题 + 2 道填空题），考察本课核心语法点（不是简单词汇翻译）。选项与答案中不得出现不存在的词
   - 选择题 type="MULTIPLE_CHOICE"，answer 为选项索引（数字 0-3）
   - 填空题 type="FILL_BLANK"，answer 为答案字符串
7. ${lesson.role === "review" ? "本课为复习课，请在对话和练习中综合运用本章全部语法点和词汇，用真实文化场景固化。" : "在对话和练习中复现前面已学的词汇和语法点。"}
8. 对话场景必须具有文化真实性，贴近目标语言社区的真实生活。

## 输出格式
返回 JSON：
{
  "title": "${lesson.title}",
  "article": { "body": "...", "translation": "...", "gender": "male" },
  "dialogue": { "lines": [{ "speaker": "...", "text": "...", "translation": "...", "gender": "female" }] },
  "vocabulary": { "items": [{ "word": "...", "pronunciation": "...", "translation": "...", "partOfSpeech": "...", "example": "...", "exampleTranslation": "..." }] },
  "grammar": { "body": "..." },
  "exercises": { "questions": [{ "type": "MULTIPLE_CHOICE", "question": "...", "options": ["..."], "answer": 0, "explanation": "..." }] }
}

只返回 JSON，不要任何其他文字。${feedback ? `\n\n## 上次生成的问题（请逐条修正）\n${feedback}` : ""}`;
}

/**
 * Pedagogy critique (naturalness, length, culture). Kept separate from the
 * linguistic-accuracy critique, which lives in critique/ and uses the profile.
 */
export function buildCritiquePrompt(syllabus: Syllabus): string {
  const lang = syllabus.course.language;
  return `请审查以下课程内容 JSON 的质量，逐一检查并指出具体问题：

1. 【文章】是否有完整的故事情节（不是简单句型罗列）？语言是否自然地道？至少8句？
2. 【对话】是否自然流畅？有问答互动和上下文衔接？不是机械句型替换？至少8行？
3. 【词汇】例句是否典型？翻译是否准确？
4. 【语法】讲解是否清晰？有充足例句和表格？至少800字符？
5. 【练习】是否考察核心语法点？不是简单词汇翻译？
6. 【文化真实性】对话场景是否贴近${lang}社区文化？

请列出问题和改进建议。不要返回修改后的内容。`;
}
