import type { Syllabus, LessonSpec } from "./course-types";

export function lessonFileName(lessonId: string, title: string): string {
  return `${lessonId}-${title.replace(/[：:,/\\?%\*\|"<>\$]/g, "-")}.json`;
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
  feedback?: string,
): string {
  const chapter = syllabus.chapters[chapterIdx];
  const lesson = chapter.lessons[lessonIdx];
  const previous = buildPreviousContext(syllabus, chapterIdx, lessonIdx);
  const lang = syllabus.course.language;
  const learner = syllabus.course.learnerLanguage;
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;
  const principles = syllabus.languageAnalysis.teachingPrinciples;

  return `你是一位语言教材编写专家。请根据以下大纲生成一课完整的教材内容。

## 文字与教学要求（极其重要）
${enforcement}
${principles}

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
1. article：8-10 句短文（${lang}），有完整的故事情节或场景描述（不是简单句型罗列），附${learner}翻译。在 article 必须加 "gender": "male" 或 "female"（第一人称按叙述者性别，第三人称按主要人物性别或默认 "female"），决定 TTS 朗读音色
2. dialogue：8-10 行对话，自然流畅，有问答互动和上下文衔接（不是机械句型替换），每行含 speaker、text（${lang}）、translation（${learner}）、gender（按说话人性别填 "male" 或 "female"，决定 TTS 朗读音色，务必与角色性别一致）
3. vocabulary：10-12 个词汇，每个含 word、pronunciation（IPA或罗马音）、translation（${learner}）、partOfSpeech、example（${lang}例句）、exampleTranslation（${learner}翻译）。例句要典型，体现该词的真实用法
4. grammar：Markdown 格式语法讲解，含例句和对比表格，至少 800 字符
5. exercises：4 道练习题（2 道选择题 + 2 道填空题），考察本课核心语法点（不是简单词汇翻译）
   - 选择题 type="MULTIPLE_CHOICE"，answer 为选项索引（数字 0-3）
   - 填空题 type="FILL_BLANK"，answer 为答案字符串
6. ${lesson.role === "review" ? "本课为复习课，请在对话和练习中综合运用本章全部语法点和词汇，用真实文化场景固化。" : "在对话和练习中复现前面已学的词汇和语法点。"}
7. 对话场景必须具有文化真实性，贴近目标语言社区的真实生活。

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

只返回 JSON，不要任何其他文字。${feedback ? `\n\n## 上次生成的问题（请修正）\n${feedback}` : ""}`;
}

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
