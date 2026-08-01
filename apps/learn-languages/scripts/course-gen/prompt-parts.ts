/**
 * Cache-aware prompt assembly contract for DeepSeek.
 *
 * DeepSeek's disk context cache only matches a prefix that starts at token 0
 * and is byte-identical across requests (see DeepSeek API docs / Context
 * Caching). To maximise cache hits, every prompt in the course-gen pipeline
 * is split into:
 *
 *   - `system`: completely stable for a given (course, language) tuple. This
 *     is the only segment DeepSeek can cache, so it must contain ALL
 *     course-level constants (role, language requirements, script
 *     enforcement, teaching principles, profile guidance, few-shot examples,
 *     output format). Goes into the system chat message.
 *
 *   - `user`: per-call variable payload (current chapter, current lesson,
 *     previous-context summary, retry feedback). Goes into the user chat
 *     message. There is no benefit to splitting this further because the
 *     cache prefix already terminates at the end of `system`.
 *
 * Builders returning this shape MUST guarantee byte-stability of `system`
 * across calls with the same inputs — any drift silently breaks the cache.
 * Memoize at the construction boundary rather than relying on call-site
 * discipline.
 */
export interface PromptParts {
  readonly system: string;
  readonly user: string;
}
