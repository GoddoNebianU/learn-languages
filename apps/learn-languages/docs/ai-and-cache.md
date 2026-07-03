# AI 管道与缓存

AI 处理采用多阶段管道路径 (位于 `src/lib/bigmodel/`)。**所有 AI 调用必须经过 `callAI` 网关**（`src/lib/ai/gateway.ts`），统一处理认证→缓存→限流→日志。禁止在 action 中直接调 LLM/TTS 服务。

> 页面如何调用 AI/TTS 见 [pages-and-routing.md](./pages-and-routing.md) 与 [feature-pages.md](./feature-pages.md)；模块层 (action 调缓存) 见 [architecture.md](./architecture.md)；AiCache schema 见 [data-model.md](./data-model.md)。

## AI Gateway (`callAI`)

所有 6 个 AI 操作（translate / dictionary / ipa / language / tts / reading）通过 `callAI()` 统一入口：

```typescript
const result = await callAI(
  "translate",
  { sourceText, sourceLanguage, targetLanguage },
  forceRefresh,
  () => serviceTranslateText(validated),
);
```

`callAI` 按顺序执行：
1. 认证：`getCurrentUserId()` → 无登录抛 `AIGatewayError`
2. 缓存：`getCached()` → 命中直接返回（不计限流）
3. 限流：`checkRateLimit()` → 超限抛 `AIGatewayError`
4. 执行：调用传入的 `executor` 函数
5. 写缓存：`setCached()`
6. 日志：`logActivity()`

加新 AI 功能只需调一次 `callAI()`，自动获得全部护栏。

## 管道清单

| 管道 | 阶段数 | LLM 调用 | 用途 |
|------|--------|----------|------|
| dictionary | 2 | 2 | 输入预处理 → 词条生成 |
| translator | 3 | 2-4 | 语言检测 → 翻译 → 可选 IPA |
| reading | 2 | 1+N | 翻译拆句 → 逐句分词对齐 |

## 管道详情

### dictionary (2 阶段, 从 4 阶段合并)

```
dictionary/
├── orchestrator.ts              # 编排 2 个阶段
├── types.ts                     # PreprocessResult, EntriesGenerationResult
├── stage1-preprocess.ts         # 输入分析 + 语义映射 + 标准形式 (1 LLM)
└── stage4-entriesGeneration.ts  # 词条生成 (1 LLM) [文件名保留旧编号]
```

- **调用者**: `dictionary-action.ts` 直接调 `executeDictionaryLookup` (无 service 层)
- **错误处理**: 自定义 `LookUpError`,验证 LLM 输出字段完整性
- **缓存**: action 层用 operation `"dictionary"`,见下文

### translator (3 阶段, 全部内联在 orchestrator.ts)

```
translator/
├── orchestrator.ts   # 3 个阶段全部内联
└── types.ts          # LanguageDetectionResult, TranslationLLMResponse
```

- **阶段 1**: `detectLanguage()` — 语言检测 (1 LLM)
- **阶段 2**: `performTranslation()` — 核心翻译 (1 LLM)
- **阶段 3** (可选): `generateIPA()` — IPA 音标,Promise.all 并行 (2 LLM)
- **调用者**: `translator-service.ts` 调 `executeTranslation`
- **IPA 失败优雅降级**: 返回空字符串而非抛出错误

### reading (2 阶段)

```
reading/
├── orchestrator.ts   # 2 个阶段全部内联
└── types.ts          # ReadingResult, SentencePair, Token, Alignment
```

- **阶段 1**: `translateAndSplit()` — 翻译源文本并按句子拆分为一一对应的句子对 (1 LLM)
- **阶段 2**: `tokenizeAndAlignOne()` × N — 每个句子对分词+逐词对齐 (N 次 LLM,Promise.all 并行)
- **调用者**: `reading-service.ts` 调 `executeReadingTranslation`
- **不缓存**: reading 结果结构复杂、上下文相关,目前**不走 ai_cache**

## AI 缓存 (核心机制)

**所有 AI 结果默认缓存。** AI 调用昂贵且非确定性 (相同输入可能得到不同翻译),缓存保证用户重查时拿到稳定结果,且节省 LLM 调用成本。

### 数据模型

```prisma
model AiCache {
  id        Int      @id @default(autoincrement())
  operation String
  cacheKey  String   @unique
  input     Json
  output    Json
  @@index([operation])
}
```

> schema 详见 [data-model.md](./data-model.md)。

### 5 个缓存操作

| operation | 调用者 (action) | cacheParams | forceRefresh 参数名 |
|-----------|-----------------|-------------|---------------------|
| `"translate"` | `translator-action.ts` `actionTranslateText` | `{ sourceText, sourceLanguage, targetLanguage }` | `forceRetranslate` |
| `"dictionary"` | `dictionary-action.ts` `actionLookUpDictionary` | `{ text, queryLang, definitionLang }` | `forceRefresh` |
| `"ipa"` | `translator-action.ts` `genIPA` | `{ text }` | `forceRefresh` (default false) |
| `"language"` | `translator-action.ts` `genLanguage` | `{ text }` | `forceRefresh` (default false) |
| `"tts"` | `providers/tts.ts` `synthesizeTts` | `{ text }` | `forceRefresh` (default false) |

> `reading` **不缓存**——结构复杂、上下文相关,每次重新翻译分词。

### 缓存服务 `src/modules/ai-cache/ai-cache-service.ts`

单文件 service (无 action/dto),被 5 个 operation 复用。导出 3 个函数:

```typescript
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function getCached<T>(
  operation: string,
  params: Record<string, string>,
): Promise<T | null>;

export async function setCached<T>(
  operation: string,
  params: Record<string, string>,
  output: T,
): Promise<void>;
```

### Cache Key 生成

```
makeCacheKey(operation, params):
  1. 对 params 的 key 字典序排序
  2. 拼成 "k1=v1&k2=v2" 形式
  3. 返回 "{operation}:{pairs}"

  示例: ("translate", { sourceText: "hello", sourceLanguage: "auto", targetLanguage: "zh" })
       → "translate:sourceLanguage=auto&sourceText=hello&targetLanguage=zh"
```

**关键**: 所有 params 值先经 `normalizeText()` (trim + lowercase + 折叠空白),保证 "Hello World" 和 "  hello world " 命中同一缓存。

### 标准调用模式

每个 AI action 都遵循这个模板:

```typescript
const cacheParams = {
  text: normalizeText(validated.text),
  queryLang: validated.queryLang,
  definitionLang: validated.definitionLang,
};

if (!validated.forceRefresh) {
  const cached = await getCached<ActionOutput>("dictionary", cacheParams);
  if (cached) return { success: true, message: "Lookup (cached)", data: cached };
}

const result = await executeDictionaryLookup(...);
await setCached("dictionary", cacheParams, result);
await logActivity({ userId, action: "DICTIONARY.LOOKUP", ... });
return { success: true, message: "Lookup completed", data: result };
```

**容错**: `getCached`/`setCached` 内部 try/catch,**缓存失败永不阻断主操作**——读缓存失败按 miss 处理,写缓存失败继续返回结果。

### forceRefresh 机制

`forceRefresh=true` (或 translate 的 `forceRetranslate=true`) 跳过 `getCached`,直接调 AI 管道,生成后用 `setCached` upsert 覆盖旧缓存。

UI 触发点:
- **词典** "重新查询" 按钮 → `actionLookUpDictionary({ ..., forceRefresh: true })`
- **翻译** "重试" 按钮 → `actionTranslateText({ ..., forceRetranslate: true })`
- **TTS** "重新生成" 按钮 → `speak(text)` (默认 `forceRefresh=true`,见下文)

默认行为 (`forceRefresh=false`): 优先用缓存,缓存命中直接返回,**不调 AI 管道,不计费**。

## TTS 缓存与 `useAudioPlayer`

TTS 是最特殊的缓存场景:音频文件大、合成慢、用户可能反复听同一段。缓存策略由两层配合。

### `synthesizeTts(text, forceRefresh = false)` server action

`src/lib/providers/tts.ts`,对接 inference.sh OmniVoice (600+ 语言,WAV 24kHz):

```typescript
export async function synthesizeTts(text: string, forceRefresh = false) {
  const cacheParams = { text: normalizeText(text) };

  if (!forceRefresh) {
    const cached = await getCached<{ audio: string; contentType: string }>("tts", cacheParams);
    if (cached) return cached;
  }

  const result = await fetchPrimaryTtsAudio(text);
  if (!result.ok) return null;

  const output = {
    audio: Buffer.from(result.buffer).toString("base64"),
    contentType: result.contentType,
  };

  await setCached("tts", cacheParams, output);
  await logActivity({ ... });
  return output;
}
```

返回 `{ audio: base64String, contentType } | null`。**API Key 服务端从 DB 读取,永不暴露给前端**。OmniVoice 流程: POST `/run` → 轮询 `GET /tasks/:id` (status=10 完成) → 下载 `output.audio` URL → base64 编码。

### `useAudioPlayer` hook 的缓存分层

`src/hooks/useAudioPlayer.ts` 暴露 `speak` 和 `playOrReplay` 两个方法,**默认 forceRefresh 相反**:

```typescript
export function useAudioPlayer() {
  const lastSpokenTextRef = useRef<string | null>(null);

  const speak = useCallback(async (text: string, forceRefresh = true) => {
    const result = await synthesizeTts(text, forceRefresh);
  }, []);

  const playOrReplay = useCallback(async (text: string) => {
    if (blobUrlRef.current && lastSpokenTextRef.current === text) {
      await replay();
    } else {
      await speak(text, false);
    }
  }, [replay, speak]);

  return { speak, playOrReplay, ... };
}
```

| 方法 | forceRefresh | 触发条件 | 行为 |
|------|--------------|----------|------|
| `speak(text)` | 默认 **true** | "重新生成"按钮 (UI 把 speak 当 regenerate 传) | 跳过缓存,调 OmniVoice 合成新音频 |
| `speak(text, false)` | false | 内部由 playOrReplay 调用 | 优先用 TTS 缓存 |
| `playOrReplay(text)` | 自动判断 | "播放"按钮 (UI 当 playOrReplay 传) | 同文本→重播本地 blob;新文本→用缓存 |

### SpeakButtons 统一组件

`src/components/ui/SpeakButtons.tsx` 是项目唯一的 TTS UI——两个 IconButton:`Volume2` (playOrReplay) + `RefreshCw` (regenerate)。

```tsx
<SpeakButtons
  text={line.text}
  playOrReplay={playOrReplay}
  regenerate={speak}
  isLoading={isLoading}
/>
```

调用方: courses LessonViewClient (article/dialogue/vocabulary/grammar)、dictionary NormalMode/ReadingMode、memorize MemorizeCard。详见 [components-and-design-system.md](./components-and-design-system.md)。

## 共享依赖

> LLM/TTS/SMTP 等外部 API 对接代码统一收口在 `src/lib/providers/`,管道通过 `getAnswer()` / `synthesizeTts()` 调用。`bigmodel/` 仅保留管道编排逻辑。

| 文件 | 导出 | 用途 |
|------|------|------|
| `@/lib/providers/llm.ts` | `getAnswer(prompt)` | LLM API 封装 (fetch + 指数退避重试,最多 2 次,30s 超时) |
| `@/lib/providers/tts.ts` | `synthesizeTts(text, forceRefresh)` | TTS server action |
| `@/modules/ai-cache/ai-cache-service` | `normalizeText`, `getCached`, `setCached` | 缓存读写 |
| `@/utils/json` | `parseAIGeneratedJSON<T>()` | 解析 AI 返回的 JSON (含 markdown 代码块) |
| `@/lib/errors` | `LookUpError` | 词典管道专用错误类 |
| `@/lib/logger` | `createLogger()` | 所有管道文件使用 |

## "use server" 类型限制

`providers/llm.ts` 和 `providers/tts.ts` 标记了 `"use server"`,Turbopack 在运行时无法正确擦除 `type` 别名。

- **内联类型**: 禁止在 `"use server"` 文件使用 `type` 别名 (`type Messages = ...`)、`export type {}`、`export *`
- 违反会导致运行时 `ReferenceError: Xxx is not defined`

`providers/tts.ts` 仅使用内联的原始类型 (`string` 等)。缓存调用通过 `await import("@/modules/ai-cache/ai-cache-service")` 动态导入 (避免在 `"use server"` 顶层引入类型副作用)。

## 添加新管道

1. 创建目录 `src/lib/bigmodel/{name}/`
2. 创建 `types.ts` 定义阶段间传递的接口
3. 创建 `stage{n}-{name}.ts` 实现各阶段 (或内联在 orchestrator)
4. 创建 `orchestrator.ts` 编排调用顺序
5. 在 Service 或 Action 层调用 orchestrator
6. **如需缓存**: 在 action 内用 `getCached`/`setCached`,operation 名唯一 (如 `"myfeature"`),params 全部经 `normalizeText`
7. 使用 `getAnswer()` 调 LLM,`parseAIGeneratedJSON()` 解析响应

## AI 响应解析

```typescript
import { parseAIGeneratedJSON } from "@/utils/json";
const result = parseAIGeneratedJSON<ExpectedType>(aiResponseString);
```
