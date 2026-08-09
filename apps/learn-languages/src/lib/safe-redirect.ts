/**
 * 返回安全的同源相对重定向路径，输入不安全时返回 null。通过拒绝绝对 URL、协议相对
 * URL（`//host`）、反斜杠变体（`/\host`）以及任何解码后解析出 scheme 的内容，防止
 * 通过 `?redirect=` 查询参数发起的开放重定向攻击。
 *
 * 消费侧（`router.push(redirect)` 之前）和传播侧（转发进另一个 `?redirect=` 之前）
 * 都要使用。
 */
export function getSafeRedirectPath(path: string | null | undefined): string | null {
  if (!path) return null;
  // 必须是相对路径：以 "/" 开头但不能是 "//" 或 "/\"
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//") || path.startsWith("/\\")) return null;
  // 拒绝解码后解析为绝对 URL / scheme 的值
  try {
    const decoded = decodeURIComponent(path);
    if (!decoded.startsWith("/")) return null;
    if (decoded.startsWith("//") || decoded.startsWith("/\\")) return null;
  } catch {
    // 格式错误的 URI 序列——拒绝
    return null;
  }
  return path;
}
