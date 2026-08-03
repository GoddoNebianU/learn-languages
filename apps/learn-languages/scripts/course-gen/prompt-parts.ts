/**
 * 面向 DeepSeek 的缓存感知 prompt 组装契约。
 *
 * DeepSeek 的磁盘上下文缓存只匹配从 token 0 开始且跨请求字节完全
 * 相同的前缀（见 DeepSeek API 文档 / Context Caching）。为了最大化
 * 缓存命中，course-gen 管线中的每个 prompt 都拆分为：
 *
 *   - `system`：对于给定的 (course, language) 元组完全稳定。这是
 *     DeepSeek 唯一能缓存的部分，所以必须包含所有课程级常量（角色、
 *     语言要求、文字强制规则、教学原则、profile 指导、few-shot 示例、
 *     输出格式）。进入 system chat 消息。
 *
 *   - `user`：每次调用的可变负载（当前章节、当前课时、前置上下文摘要、
 *     重试反馈）。进入 user chat 消息。进一步拆分没有收益，因为缓存
 *     前缀在 `system` 结束时就终止了。
 *
 * 返回此 shape 的构建器必须保证相同输入下 `system` 的字节稳定性——
 * 任何漂移都会静默破坏缓存。在构建边界处做记忆化，而不是依赖调用方
 * 的纪律。
 */
export interface PromptParts {
  readonly system: string;
  readonly user: string;
}
