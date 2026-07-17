import { getAnswer } from "@/lib/ai/llm";
import { escapeXml } from "@/lib/ai/utils";
import { parseAIGeneratedJSON } from "@/utils/json";
import { preprocessResultSchema } from "./types";
import type { PreprocessResult } from "./types";
import { errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("dictionary-preprocess");

type ScriptFamily = "latin" | "cjk" | "korean" | "arabic" | "cyrillic" | "unknown";

function detectScript(text: string): ScriptFamily {
  for (const char of text) {
    const cp = char.codePointAt(0);
    if (cp === undefined) continue;
    // Arabic + Arabic Extended + Arabic Presentation Forms
    if ((cp >= 0x0600 && cp <= 0x06ff) || (cp >= 0x0750 && cp <= 0x077f) || (cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff)) return "arabic";
    // CJK Unified Ideographs + CJK Extension A/B
    if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf)) return "cjk";
    // Hiragana + Katakana (treat as CJK since Japanese uses kanji too)
    if ((cp >= 0x3040 && cp <= 0x309f) || (cp >= 0x30a0 && cp <= 0x30ff)) return "cjk";
    // Hangul
    if ((cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0x1100 && cp <= 0x11ff)) return "korean";
    // Cyrillic
    if ((cp >= 0x0400 && cp <= 0x04ff) || (cp >= 0x0500 && cp <= 0x052f)) return "cyrillic";
    // Latin (basic + extended)
    if ((cp >= 0x0041 && cp <= 0x007a) || (cp >= 0x00c0 && cp <= 0x024f)) return "latin";
  }
  return "unknown";
}

const QUERY_LANG_SCRIPT_MAP: Record<string, ScriptFamily> = {
  english: "latin",
  chinese: "cjk",
  japanese: "cjk",
  korean: "korean",
  italian: "latin",
  uyghur: "arabic",
};

function inputScriptDiffersFromQueryLang(text: string, queryLangNative: string): boolean {
  const inputScript = detectScript(text);

  const langEntries: Array<{ nativeName: string; script: ScriptFamily }> = [
    { nativeName: "English", script: "latin" },
    { nativeName: "中文", script: "cjk" },
    { nativeName: "日本語", script: "cjk" },
    { nativeName: "한국어", script: "korean" },
    { nativeName: "Italiano", script: "latin" },
    { nativeName: "ئۇيغۇرچە", script: "arabic" },
  ];

  const expectedScript = langEntries.find((e) => queryLangNative === e.nativeName)?.script;
  if (!expectedScript || inputScript === "unknown") return false;

  return inputScript !== expectedScript;
}

function buildPreprocessPrompt(text: string, queryLang: string, retryHint?: string): string {
  const retrySection = retryHint
    ? `
【⚠️ 重要提醒】
${retryHint}
你必须输出查询语言"${queryLang}"中的词，不要输出用户原始输入。
`
    : "";

  return `
你是一个词典预处理系统。你的核心任务是将用户输入转换为查询语言的词典原形。

用户输入：<input>${escapeXml(text)}</input>
查询语言：<queryLang>${queryLang}</queryLang>
${retrySection}
【处理流程（严格按顺序执行）】

第一步：识别输入语言
判断用户输入是什么语言（英语、中文、日语等）。

第二步：语言转换（最重要的一步！）
- 如果输入语言 ≠ 查询语言：必须先将输入翻译为查询语言的对应词
- 如果输入语言 = 查询语言：跳过翻译，直接进入第三步

翻译示例（必须严格遵守）：
- 查询语言=ئۇيغۇرچە，输入="japanese" → standardForm 必须是 "ياپونىيە"
- 查询语言=中文，输入="japanese" → standardForm 必须是 "日语"
- 查询语言=English，输入="日语" → standardForm 必须是 "Japanese"
- 查询语言=中文，输入="cat" → standardForm 必须是 "猫"
- 查询语言=English，输入="猫" → standardForm 必须是 "cat"
- 查询语言=English，输入="cats" → standardForm 必须是 "cat"（同语言，只做词形还原）

第三步：词形还原
将上一步的结果还原为词典原形（lemma）。只要该词存在任何词形变化，就必须还原为原形——一律适用，不要因语言而跳过。
- 复数 cats 的原形是 cat
- 过去式 ran 的原形是 run，走った 的原形是 走る
- 派生词 shamefully 的原形是 shame
- 比较级 bigger 的原形是 big
- 活用形 먹었어 的辞典形是 먹다
- 短语不还原，保留完整形式
（本步只说明「如何还原为原形」，不使用箭头符号。inflectionNote 的箭头方向以末尾「注意」一节的规则为准，不要把本步的措辞带进 inflectionNote。）

第四步：验证
确认 standardForm 是查询语言中的词，不是输入语言的词。

返回 JSON：
{
  "isValid": boolean,
  "inputType": "word" | "phrase",
  "standardForm": "词典原形（必须是查询语言）",
  "confidence": "high" | "medium" | "low",
  "reason": "错误原因，成功时为空字符串",
  "inflectionNote": "当输入不是原形时填写：先一句话点明原形及其变形类型，再用 → 从原形串联到用户输入（原形在前、用户输入在后，详见下方示例）。输入即原形（含仅做语言间翻译）时留空字符串"
}

注意：
- isValid=false 时，在 reason 中说明原因
- 成功时 reason 为空字符串 ""
- inflectionNote 规则：只要用户输入存在词形变化（一律适用，不要因语言而省略），就必须给出变形箭头链。
  【箭头方向（硬性要求）】链的第一个词永远是原形（即 standardForm），最后一个词永远是用户输入；箭头方向恒为「原形 → … → 用户输入」。绝不能反过来写成「用户输入 → 原形」。
  【格式】先用一句话点明原形及其变形类型，再用 → 从原形串联到用户输入；多步变形要列出全部中间形式，每步可在括号内标注发生了什么变化。
  示例（inflectionNote 的值）：
  · 输入 "cats"：应输出 "cat 的复数形式：cat → cats"
  · 输入 "ran"：应输出 "run 的过去式：run → ran"
  · 输入 "shamefully"：应输出 "由原形 shame 经派生：shame → shameful（加 -ful，形容词）→ shamefully（加 -ly，副词）"
  · 输入 "走った"：应输出 "走る 的过去形：走る → 走った"
  · 多步变形同理：原形 → 中间形式1（变化）→ 中间形式2（变化）→ … → 用户输入
  【禁止】不要输出 "cats → cat"、"ran → run" 这类「用户输入 → 原形」的反向链——那是还原方向，不是变形链。
- 只返回 JSON，不要其他文字
`.trim();
}

function validatePreprocessResult(result: PreprocessResult): PreprocessResult {
  if (typeof result.isValid !== "boolean") {
    throw new Error("预处理：isValid 字段类型错误");
  }

  if (!result.standardForm || result.standardForm.trim().length === 0) {
    throw new Error(result.reason || "预处理：standardForm 为空");
  }

  if (!["word", "phrase"].includes(result.inputType)) {
    result.inputType = result.standardForm.includes(" ") ? "phrase" : "word";
  }

  let confidence: "high" | "medium" | "low" = "low";
  const cv = result.confidence?.toLowerCase();
  if (cv === "高" || cv === "high") confidence = "high";
  else if (cv === "中" || cv === "medium") confidence = "medium";
  else log.warn("Unexpected confidence value from LLM", { confidence: result.confidence });

  return {
    isValid: result.isValid,
    inputType: result.inputType as "word" | "phrase",
    standardForm: result.standardForm,
    confidence,
    reason: typeof result.reason === "string" ? result.reason : "",
    inflectionNote: typeof result.inflectionNote === "string" && result.inflectionNote.trim() ? result.inflectionNote.trim() : undefined,
  };
}

/**
 * Guarantee the inflection-note arrow chain runs base form → … → user input.
 * The LLM sometimes emits the reversed "restoration" direction; when the
 * reversal is unambiguous (chain starts with the input and ends with the
 * standardForm) the chain is flipped. Per-step parenthetical notes travel with
 * their term, and notes whose direction can't be determined are left untouched.
 */
function normalizeInflectionNoteDirection(
  result: PreprocessResult,
  input: string,
): PreprocessResult {
  const note = result.inflectionNote;
  if (!note || !note.includes("→")) return result;

  const nBase = result.standardForm.trim().toLowerCase();
  const nInput = input.trim().toLowerCase();
  if (nBase === nInput) return result;

  const parts = note.split("→");
  if (parts.length < 2) return result;

  const extractWord = (raw: string): string => {
    let s = raw.trim();
    const colon = Math.max(s.lastIndexOf("："), s.lastIndexOf(":"));
    if (colon !== -1) s = s.slice(colon + 1);
    const paren = s.search(/[（(]/);
    if (paren !== -1) s = s.slice(0, paren);
    const tokens = s.trim().split(/\s+/).filter(Boolean);
    return (tokens[tokens.length - 1] ?? "").toLowerCase();
  };

  const firstWord = extractWord(parts[0]);
  const lastWord = extractWord(parts[parts.length - 1]);

  const alreadyCorrect = firstWord === nBase && lastWord === nInput;
  const reversed = firstWord === nInput && lastWord === nBase && firstWord !== lastWord;
  if (alreadyCorrect || !reversed) return result;

  // Keep the descriptive lead-in (up to the last colon) and reverse only the chain.
  const firstRaw = parts[0];
  const colon = Math.max(firstRaw.lastIndexOf("："), firstRaw.lastIndexOf(":"));
  const leadIn = colon !== -1 ? firstRaw.slice(0, colon + 1) : "";
  const firstTerm = colon !== -1 ? firstRaw.slice(colon + 1) : firstRaw;

  const terms = [
    firstTerm.trim(),
    ...parts.slice(1, -1).map((p) => p.trim()),
    parts[parts.length - 1].trim(),
  ];
  const reversedChain = terms.reverse().join(" → ");
  const fixedNote = leadIn ? `${leadIn}${reversedChain}` : reversedChain;

  log.info("Corrected reversed inflection-note chain direction", { from: note, to: fixedNote });
  return { ...result, inflectionNote: fixedNote };
}

export async function preprocessInput(text: string, queryLang: string): Promise<PreprocessResult> {
  try {
    const result = await callPreprocessLLM(text, queryLang);

    if (!result.isValid) {
      return result;
    }

    let finalResult = result;

    if (
      result.standardForm.trim().toLowerCase() === text.trim().toLowerCase() &&
      inputScriptDiffersFromQueryLang(text, queryLang)
    ) {
      log.info("LLM returned untranslated input, retrying with explicit hint", {
        text,
        queryLang,
        standardForm: result.standardForm,
      });

      const retried = await callPreprocessLLM(
        text,
        queryLang,
        `上一次你返回了 "${result.standardForm}"，这是用户原始输入，不是查询语言的词。请将输入翻译为查询语言"${queryLang}"的对应词。`
      );

      if (retried.isValid && retried.standardForm.trim().toLowerCase() !== text.trim().toLowerCase()) {
        log.info("Retry succeeded", { standardForm: retried.standardForm });
        finalResult = retried;
      } else {
        log.warn("Retry also returned untranslated input, using original result", {
          standardForm: retried.standardForm,
        });
      }
    }

    return normalizeInflectionNoteDirection(finalResult, text);
  } catch (error) {
    log.error("Preprocess failed", {
      error: errorMessage(error),
    });
    throw error;
  }
}

async function callPreprocessLLM(text: string, queryLang: string, retryHint?: string): Promise<PreprocessResult> {
  const prompt = buildPreprocessPrompt(text, queryLang, retryHint);

  const result = await getAnswer(
    [
      {
        role: "system",
        content: "你是词典预处理系统，只返回 JSON。你的首要任务是确保 standardForm 使用查询语言。",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    { jsonMode: true }
  ).then((s) => parseAIGeneratedJSON<PreprocessResult>(s, preprocessResultSchema));

  return validatePreprocessResult(result);
}
