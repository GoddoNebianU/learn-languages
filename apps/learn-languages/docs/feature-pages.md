# 功能页详解

复杂功能页的详细结构与交互。简单页 (translator/text-speaker/alphabet/explore/favorites) 参见 [pages-and-routing.md](./pages-and-routing.md)。

> AI 管道+缓存见 [ai-and-cache.md](./ai-and-cache.md);组件定义 (SpeakButtons/DeckCard 等) 见 [components-and-design-system.md](./components-and-design-system.md);数据模型 (Deck.source/ChapterItem.deckId) 见 [data-model.md](./data-model.md)。

## Courses 课程

课程 (Course) → 章节 (Chapter) → 章节 item (ChapterItem) 三级结构,支持报名 (CourseEnrollment)。**内容存于数据库 `ChapterItem.content` JSON 字段,与代码分离**。课程浏览/详情/课文对未登录用户开放,编辑需登录且为作者。

### 模块结构 (已按职责拆分)

```
src/modules/course/
├── course-action.ts              # 课程本体 CRUD
├── course-chapter-action.ts      # 章节 CRUD + 排序
├── course-enrollment-action.ts   # 报名/取消/查询 + enrollment-repository
├── course-enrollment-repository.ts
├── course-action-helpers.ts      # 共享鉴权工具 (checkOwnership)
├── course-action-dto.ts          # Zod schemas + 输入输出类型
├── course-service.ts             # 业务逻辑 + serviceCheckOwnership (三级)
├── course-service-dto.ts
├── course-repository.ts          # Prisma CRUD
└── course-repository-dto.ts      # 输入输出类型 + LessonContent 形状
```

> 原 `course-action.ts` 超 400 行,按职责拆为 course-action + course-chapter-action + course-enrollment-action。`pnpm lint:max-lines` 强制。

### 内容类型 (ChapterItem.type)

`ChapterItemType = "LESSON" | "ARTICLE" | "DIALOGUE" | "MEMORIZE" | "EXERCISE"`

**主用类型是 `LESSON`**——一节课可同时包含多种内容块。`content` 字段形状 (`LessonContent` 接口):

```typescript
interface LessonContent {
  article?:    { body: string; translation?: string };
  dialogue?:   { lines: DialogueLine[] };
  vocabulary?: { items: VocabularyItem[] };
  grammar?:    { body: string };
  exercises?:  { questions: ExerciseQuestion[] };
}
```

> 旧式单类型 (纯 ARTICLE/DIALOGUE/EXERCISE) 仍支持,`components/ContentViewers.tsx` 是兼容查看器。新课程统一用 LESSON。

### 课程详情 (`/courses/[id]`)

`CourseDetailClient.tsx` — 章节目录渲染,**单项章节折叠**:

```typescript
const singleItem = chapter.items.length === 1 ? chapter.items[0] : null;

if (singleItem) {
  return <Link href={`/courses/${courseId}/lesson/${singleItem.id}`}>...</Link>;
}
return <Card>...章节头 + items.map(...)</Card>;
```

- 课程头: 标题/描述/语言/visibility badge + "Edit Course" (仅 isOwner) + "Enroll" (仅非作者登录用户)
- 报名状态: `actionCheckEnrollment` 挂载时查,"Enroll"/"Unenroll" 切换调 `actionEnrollCourse`/`actionUnenrollCourse`
- 例: Uyghur 课程 = 8 章 × 3 课 = 24 课,每章 3 个 LESSON item

### 课程编辑器 (`/courses/[id]/edit`) — 5 个文件

仅课程作者 (`isOwner`) 可访问,Server page 所有权校验失败 `notFound()`。

```
edit/
├── page.tsx                (52 行)  # Server: 所有权校验 + 预取 course + chapters + items
├── CourseEditClient.tsx    (308 行) # Client: 三栏布局编排 + selection state
├── CourseSidebarTree.tsx   (143 行) # 左栏: 课程/章节/课文树 (增删/排序/选中)
├── CourseMetaEditor.tsx    (101 行) # 中栏顶: 课程元信息 (title/desc/language/visibility)
└── LessonContentEditor.tsx (353 行) # 中栏体: 单课内容编辑 (5 个内容块独立编辑)
```

**三栏布局** (`CourseEditClient.tsx`):

```tsx
<div className="grid grid-cols-[260px_1fr]">
  <CourseSidebarTree
    course={course}
    chapters={chapters}
    selection={selection}
    handlers={{ onSelect: setSelection, onAddChapter, onAddLesson, ... }}
  />
  <div>
    {selection.kind === "course" && <CourseMetaEditor course={course} onSaved={() => router.refresh()} />}
    {selection.kind === "chapter" && <ChapterTitleEditor ... />}
    {selection.kind === "lesson" && <LessonContentEditor lesson={selectedLesson} onSave={...} />}
  </div>
</div>
```

**SidebarSelection** 类型: `{ kind: "course" | "chapter" | "lesson", ... }`——选中什么就渲染对应编辑器。

**LessonContentEditor** 内部按 5 个内容块独立编辑 (article/dialogue/vocabulary/grammar/exercises),每个块有"展开/折叠"+"保存"按钮,失焦或显式保存调 `actionUpdateChapterItem({ content })`。

### 课文学习 (`/courses/[id]/lesson/[itemId]`)

`LessonViewClient.tsx` (321 行) — 渲染课文,**集成查词弹窗**。

```tsx
const { speak, playOrReplay, isLoading } = useAudioPlayer();
const [dictWord, setDictWord] = useState<string | null>(null);

function ClickableWords({ children, onClick }) {
  return children.split(/(\s+)/).map((part) => (
    <span onClick={() => onClick(clean)} className="cursor-pointer hover:bg-primary-100">
      {part}
    </span>
  ));
}

const markdownComponents = {
  p: ({ children }) => <p><ClickableWords onClick={setDictWord}>{children}</ClickableWords></p>,
  li: ({ children }) => <li><ClickableWords onClick={setDictWord}>{children}</ClickableWords></li>,
};

{dictWord && (
  <DictionaryModal word={dictWord} queryLang={ql} defLang={dl} onClose={() => setDictWord(null)} />
)}
```

**每个内容块都配 SpeakButtons** (article/dialogue 段落、词汇表单词、grammar),用共享 `useAudioPlayer`:
- `playOrReplay` (Volume2 图标) — 用缓存或重播本地 blob
- `regenerate` = `speak` (RefreshCw 图标) — 跳过缓存重新合成

**RTL 语言支持**: `RTL_LANGUAGES = ["uyghur", "arabic", "hebrew", ..."]`,`courseLanguage` 命中时文章/对话加 `dir="rtl"`。

**词汇表 (vocabulary)** 渲染为表格,每行单词 + 发音 + 翻译 + 例句 + SpeakButtons。如 `lesson.deckId` 存在,显示 "Study" 链接到 `/memorize?deck_id=${lesson.deckId}`——每节课自动有一个 `source="course"` 的词汇 Deck。

### DictionaryModal 组件

`courses/[id]/lesson/[itemId]/DictionaryModal.tsx` (99 行) — **弹窗组件,不是新页面**。

```tsx
export function DictionaryModal({ word, queryLang, defLang, onClose }) {
  useEffect(() => {
    actionLookUpDictionary({ text: word, queryLang, definitionLang: defLang })
      .then((res) => { if (res.success) setResult(res.data); });
  }, [word, queryLang, defLang]);

  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>  {/* 点遮罩关闭 */}
      <div className="max-w-md rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        {/* word + standardForm + entries[{ipa, partOfSpeech, definition, example}] */}
      </div>
    </div>
  );
}
```

调 `actionLookUpDictionary` (走 AI 缓存,详见 [ai-and-cache.md](./ai-and-cache.md))。同一个词二次点击直接命中缓存。

### 查找位置

| 任务 | 位置 | 备注 |
|------|------|------|
| 课程 CRUD | `course-action.ts` | 课程本体 (create/update/delete/get/list) |
| 章节 CRUD | `course-chapter-action.ts` | 章节 + 排序 (sortOrder 自动算) |
| 报名 | `course-enrollment-action.ts` | enroll/unenroll/check/getEnrolled |
| 内容存储 | `ChapterItem.content` JSON | LessonContent 形状 |
| 课文渲染 | `LessonViewClient.tsx` | 5 内容块 + SpeakButtons + ClickableWords |
| 查词弹窗 | `DictionaryModal.tsx` | actionLookUpDictionary |
| 课程编辑 | `edit/CourseEditClient.tsx` 三栏 | Sidebar + Meta + Lesson 编辑器 |
| 单项章节折叠 | `CourseDetailClient.tsx` | `chapter.items.length === 1` 时扁平化 |
| 三级所有权 | `course-action-helpers.ts` | course → chapter → item |
| 公开课程访问 | `[id]/page.tsx` | `isOwner || isPublic` 校验 |
| i18n | 暂无 (硬编码英文) | 后续国际化 |

---

## Decks 牌组管理

牌组 CRUD + 卡片拖拽排序 + 多 Modal 表单。项目最复杂的独立功能页。**Deck.source 字段区分用户自建牌组 vs 课程派生牌组**——`/decks` 页两标签。

### 结构

```
src/app/(learn)/decks/
├── page.tsx                 # Server: getCurrentUserId → redirect if null → DecksClient
├── DecksClient.tsx          # Client (250 行): 两标签 + 牌组列表 + 拖拽 + 创建 Modal
├── DeckCard.tsx             # Client (242 行): SortableDeckCard 包装 + DeckCard 实现
├── loading.tsx
└── [deck_id]/
    ├── page.tsx             # Server: actionGetDeckById → 所有权/可见性校验 → InDeck
    ├── InDeck.tsx           # Client: 牌组详情 (卡片列表 + 拖拽 + 批量删除)
    ├── CardItem.tsx         # Client: 卡片条目 (拖拽手柄/正反面/隐藏切换/编辑入口)
    ├── AddCardModal.tsx     # Client: 添加卡片 (多释义动态表单)
    └── EditCardModal.tsx    # Client: 编辑卡片 (预填表单)
```

### Deck Source 字段与两标签

`DecksClient` 把 decks 按 `source` 分两组:

```typescript
const myDecks = decks.filter((d) => !d.source);
const courseDecks = decks.filter((d) => d.source === "course");

```

课程派生 Deck 由课程编辑器在创建 LESSON 时自动生成 (含词汇卡片),用户在 `/decks` 看到但不能拖拽/重命名/删除,只能点击进入 `/memorize` 学习。

> Deck.source 与 ChapterItem.deckId 的松耦合关系见 [data-model.md](./data-model.md)。

### DeckCard 组件 (从 DecksClient 提取)

`DeckCard.tsx` 导出两个组件:
- **`SortableDeckCard`**: `@dnd-kit/sortable` 包装,加拖拽手柄 (GripVertical),转发到 DeckCard
- **`DeckCard`**: 牌组条目 UI——名称/可见性 badge/卡片数/操作按钮 (公开切换/重命名/删除) + 两个 Modal (重命名/删除确认)

```tsx
<SortableDeckCard deck={deck} onUpdateDeck={...} onDeleteDeck={...}>
  {/* 内部: 拖拽手柄 + <DeckCard /> */}
</SortableDeckCard>
```

### 拖拽排序

两层拖拽均用 `@dnd-kit`:
- **牌组排序**: DecksClient + SortableDeckCard, dragEnd 调 `actionReorderDecks` (**仅 myDecks 可拖拽,courseDecks 不参与**)
- **卡片排序**: InDeck + SortableCardItem, dragEnd 调 `actionReorderCards`
- 排序字段: `sortOrder` (数据库字段)

### Server→Client 双层委托

```
/decks:
  page.tsx (Server: userId 校验 + redirect if null)
  → DecksClient (Client: 数据获取 + 全部 UI)

/decks/[deck_id]:
  page.tsx (Server: 权限校验 + generateMetadata)
  → InDeck (Client: 数据获取 + 拖拽 + Modal 管理)
    → CardItem → EditCardModal / 删除确认
    → AddCardModal (由 InDeck 控制开关)
```

### 备注

- 卡片支持 `hidden` 字段,隐藏后不出现在 memorize 页面;CardItem 有 EyeOff/Eye 切换
- 牌组 visibility: PUBLIC | PRIVATE,公开牌组可被其他用户浏览 (explore 路由)
- explore 和 favorites 复用 deck-action 的公开/收藏查询

---

## Dictionary 词典

AI 词典查询页,两种模式: NormalMode (单词查询) 和 ReadingMode (逐词查词+存卡)。**NormalMode 和 ReadingMode 都用共享 `useAudioPlayer` + SpeakButtons 统一 TTS UI**。

### 结构

```
dictionary/
├── page.tsx                 # Server: 获取用户牌组, 渲染 DictionaryClient (需登录)
├── DictionaryClient.tsx     # Client (139 行): 模式切换, 语言选择器, 分发 Normal/Reading
├── NormalMode.tsx           # Client (250 行): 输入表单 + URL 同步 + 结果展示 + 存卡
├── ReadingMode.tsx          # Client (393 行): 逐词查词 + 查已有卡 + 增删改卡
├── DictionaryEntry.tsx      # Client: 单词条展示 (音标/词性/释义/例句) + SpeakButtons
├── SpeakButton.tsx          # (旧文件, 已被 SpeakButtons 取代, 见 components 文档)
├── LanguageSelector.tsx     # Client: 适配层, 转发到共享 LanguageSelector
├── constants.ts             # 重导出 POPULAR_LANGUAGES
├── error.tsx                # 路由级错误边界
├── loading.tsx
└── stores/
    └── dictionaryStore.ts   # Zustand (138 行): query/语言对/搜索结果/loading
```

### SpeakButtons 统一 TTS

NormalMode 和 ReadingMode 都通过共享 hook + 组件实现 TTS:

```tsx
const { speak, playOrReplay, isLoading } = useAudioPlayer();

<SpeakButtons
  text={searchResult.standardForm}
  playOrReplay={playOrReplay}
  regenerate={speak}
  isLoading={isLoading}
/>
<DictionaryEntry entry={entry} speak={speak} playOrReplay={playOrReplay} isLoading={isLoading} />
```

> SpeakButtons 的两个按钮: Volume2 (playOrReplay,用缓存)+ RefreshCw (regenerate,跳缓存)。缓存机制详见 [ai-and-cache.md](./ai-and-cache.md) TTS 章节。

### 约定

- **模式切换**: URL 查询参数 `?mode=reading`,不用客户端 state
- **Store**: NormalMode 用 `useDictionaryStore`;ReadingMode 维护独立本地状态,从 store 读语言对。`syncFromUrl()` 挂载时恢复
- **卡片操作**: NormalMode 仅 `actionCreateCard`;ReadingMode 完整 CRUD (`actionGetCardByWord` → 判断创建/更新/删除)
- **ReadingMode 逐词查词**: 监听 input 的 `onChange`,长度增加且以空格/标点结尾时触发查词;状态 `idle` → `looking-up` → `saving` → `done`/`error`
- **AI 缓存**: `actionLookUpDictionary({ ..., forceRefresh })`——重查按钮 forceRefresh=true,默认用缓存
- 类型 `TSharedEntry`/`TSharedItem` 来自 `@/shared/dictionary-type`

---

## SRT 字幕播放器

自包含字幕播放页面,全部在路由目录内,无 Server Component。Zustand 管理状态,实时同步视频与字幕。

```
srt-player/
├── page.tsx                 # 主页面 (194 行) — 文件上传 + 播放器编排 (内联所有 UI)
├── types.ts                 # 类型 + selectors (128 行)
├── components/
│   ├── SubtitleProgressBar.tsx  # 进度条 (94 行)
│   ├── ControlPanel.tsx         # [当前未被使用, 独立替代方案]
│   └── VideoPlayerPanel.tsx     # [当前未被使用]
├── hooks/                   # useFileUpload / useKeyboardShortcuts / useSubtitleSync / useVideoSync
├── stores/srtPlayerStore.ts # Zustand (216 行): 视频URL/字幕/播放/速率/自动暂停, 持有 videoRef, selectors 暴露派生状态
└── utils/subtitleParser.ts  # SRT 解析 + 时间工具
```

**约定**:
- **全部 "use client"**,文件通过 `URL.createObjectURL()` 本地加载,不上传服务器,限制 1GB
- **完全自包含**: 不依赖 `src/modules/`,不依赖服务端数据
- **自动暂停**: `useSubtitleSync` 补偿播放速率,提前 0.15s 触发
- **字幕点击查词**: 当前字幕按空格分词,每个词链接到 `/dictionary?q=word`
- **i18n**: `useTranslations("home")` + `useTranslations("srt_player")`

---

## Memorize 记忆模式

卡片复习页。**SpeakButtons 已取代内联朗读按钮**,`Memorize.tsx` 持有共享 `useAudioPlayer`,把 `speak`/`replay` 通过 props 传给 `MemorizeCard`:

```
memorize/
├── page.tsx             # Server: getCurrentUserId → actionGetDeckById → 所有权/公开校验 → Memorize
├── Memorize.tsx         # Client: 主页面 (useAudioPlayer + useMemorizeCards + 模式切换)
├── MemorizeCard.tsx     # Client: 单卡 (正反面 + SpeakButtons)
└── useMemorizeCards.ts  # Hook: 包装 useBatchedCards (排除 hidden)
```

```tsx
const { speak, isLoading } = useAudioPlayer();
<SpeakButtons text={card.word} playOrReplay={handlePlay} regenerate={speak} isLoading={isLoading} />
```

**学习模式**: 2 种 (顺序/随机) × 切换 (翻转/听写/卡片) × 分组 (10/20/50 一组,分组模式显示双拖动条)。卡片字段: 正面 (word + IPA) / 翻面 (词性 + 释义 + 例句)。**公开牌组无需登录即可访问** (`isOwner || isPublic`)。

卡片缓存 (`useBatchedCards`) 详见 [pages-and-routing.md](./pages-and-routing.md) "卡片缓存" 章节。

---

## Reading 阅读理解

AI 驱动的阅读理解: 翻译长文本 + 逐句分词对齐 + 悬停高亮。Client Component。

```
reading/
├── page.tsx                 # Server: 渲染 ReadingClient (需登录)
├── ReadingClient.tsx        # Client (180 行): 输入表单 + 段落结果 + 翻译进度
├── reading-types.ts         # ParagraphData, HoverState
└── components/
    ├── ParagraphView.tsx    # 分词对齐渲染 + 悬停高亮
    └── ReadingInputForm.tsx # 源文本/语言输入
```

按段落逐个调 `actionReadText` → `reading orchestrator` (阶段 1 翻译拆句 + 阶段 2 逐句分词对齐,Promise.all 并行),顺序处理 (非并行),支持取消。

> **reading 不走 AI 缓存**——结构复杂、上下文相关。详见 [ai-and-cache.md](./ai-and-cache.md)。

**约定**: 点击源语言 token → 打开 `/dictionary?q=word` 新标签页 (注意: 此处是**链接,不是弹窗**,与 courses LessonViewClient 的 DictionaryModal 弹窗不同);支持翻转 (swap source/target);段落为最小翻译单元;i18n: `useTranslations("reading")`。
