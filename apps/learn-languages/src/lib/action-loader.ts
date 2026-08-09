import type { ActionResult } from "@/lib/action-result";
import { errorMessage } from "@/lib/errors";

/**
 * 从 server action 结果 promise 加载数据，成功时喂给 `onData`。
 *
 * 替代 `.then(res => { if (res.success && res.data) fn(res.data) }).catch(() => {})`
 * 这种在各客户端组件中静默吞掉后台加载错误的模式。错误总是打到 console（服务端
 * Winston logger 在 client bundle 中不可用）；传 `opts.onError` 可同时呈现用户可见
 * 反馈（如 `toast.error(t("loadFailed"))`）。
 *
 * 不成功的结果（`success: false` 或无 `data`）不视为错误——它们是正常的领域结果
 * （认证门控、校验等），由调用方在别处处理。只有抛出 / reject 的 promise 才会走到
 * 这里的错误路径。
 */
export async function safeActionLoad<T>(
  promise: Promise<ActionResult<T>>,
  onData: (data: T) => void,
  opts?: { onError?: (error: unknown) => void }
): Promise<void> {
  try {
    const res = await promise;
    if (res.success && res.data !== undefined) onData(res.data);
  } catch (e) {
    console.warn(`[action-loader] background load failed: ${errorMessage(e)}`);
    opts?.onError?.(e);
  }
}
