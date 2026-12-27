/** 通用纯文本工具。 */

/** 将数组拆分为固定大小的分块。 */
function chunk<T>(arr: readonly T[], size: number): T[][] {
  if (size < 1) throw new Error("chunk size must be >= 1");
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** 剥掉 LLM 输出可能包裹的 ```json 围栏。 */
export function stripMarkdownJson(content: string): string {
  const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  return match ? match[1].trim() : content;
}

/**
 * json_object 模式偶发把顶层数组包进对象（如 {"lemmas": [...]}）。
 * 期望数组的调用方先用它解包,否则 zod 校验拒收并烧掉重试预算。
 */
export function unwrapJsonArray(parsed: unknown): unknown {
  if (Array.isArray(parsed)) return parsed;
  if (parsed !== null && typeof parsed === "object") {
    const array = Object.values(parsed).find(Array.isArray);
    if (array) return array;
  }
  return parsed;
}

/**
 * 定长分块,但把 1 元素的尾块并入前一批——单项批次会诱发 jsonMode
 * 确定性退化为返回 {"type":"json_object"} 占位对象(l02 实测 6/6 复现)。
 */
export function chunkBalanced<T>(arr: readonly T[], size: number): T[][] {
  const batches = chunk(arr, size);
  const last = batches[batches.length - 1];
  if (batches.length >= 2 && last.length === 1) {
    batches[batches.length - 2].push(...last);
    batches.pop();
  }
  return batches;
}
