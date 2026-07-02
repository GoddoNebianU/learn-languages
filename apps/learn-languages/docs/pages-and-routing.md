# 页面与路由

Next.js App Router。3 个路由组 + 1 个管理路由 + 2 个 API route 组,单一根 layout。4 种渲染模式。

> 复杂功能页详情见 [feature-pages.md](./feature-pages.md);认证机制见 [config-and-auth.md](./config-and-auth.md);组件定义见 [components-and-design-system.md](./components-and-design-system.md)。

## 路由总览

```
src/app/
├── layout.tsx          # 唯一根 layout (ThemeProvider + NextIntlClientProvider + CapabilityHydrator + Navbar + Toaster)
├── page.tsx            # 首页 (Server Component)
├── error.tsx           # 根级错误边界 (Client)
├── not-found.tsx       # 404 页面
├── api/auth/[...all]/  # better-auth catch-all (单用户模式返回 404)
├── api/v1/             # REST API (Bearer API Key, deck/card CRUD)
├── admin/              # 管理后台 (独立 JWT 认证) — 详见 config-and-auth.md
├── (auth)/             # 认证路由组
│   ├── login/          # 登录 (Client)
│   ├── signup/         # 注册 (Client)
│   ├── logout/         # 登出 (Server, 直接调用 auth.api.signOut)
│   ├── forgot-password/# 忘记密码 (Client)
│   ├── reset-password/ # 重置密码 (Client)
│   └── users/[username]/ # 用户资料 (Server) + following/ + followers/
├── (account)/          # 账户路由组
│   ├── profile/        # 重定向到 /users/{username} 或 /decks
│   ├── settings/       # 设置 (Client, 主题 + 密度 + API Keys 管理)
│   └── api-docs/       # REST API 文档 (Server, markdown 渲染)
└── (learn)/            # 功能路由组
    ├── translator/     # 翻译 (Client 单体) — 需登录
    ├── dictionary/     # 词典 (Server→Client) — 需登录 — 详见 feature-pages.md
    ├── srt-player/     # 字幕播放器 (Client, 自含子模块) — 详见 feature-pages.md
    ├── text-speaker/   # 语音播放 (Client) — 需登录
    ├── alphabet/       # 字母学习 (Server→Client) — 公开
    ├── explore/        # 公开牌组 (Server→Client) + [id]/ 详情 — 公开
    ├── favorites/      # 收藏 (Server→Client) — 需登录
    ├── decks/          # 牌组管理 + [deck_id]/ 详情 — 需登录 — 详见 feature-pages.md
    ├── courses/        # 课程 + [id]/ 详情 + [id]/edit/ + [id]/lesson/[itemId]/ — 公开浏览, 编辑需登录
    ├── memorize/       # 记忆模式 (?deck_id=xxx) — 需登录 (公开牌组除外)
    └── reading/        # 阅读理解 (Client, AI 翻译+分词对齐) — 需登录 — 详见 feature-pages.md
```

### 课程路由 (重点)

```
courses/
├── page.tsx                              # Server: 公开课程预取 + isLoggedIn → CoursesClient
├── CoursesClient.tsx                     # Client: Explore / My Courses / Enrolled 标签
└── [id]/
    ├── page.tsx                          # Server: course + chapters + items 预取, isOwner || isPublic 校验
    ├── CourseDetailClient.tsx            # Client: 课程头 + 章节目录 (单项折叠) + Enroll
    ├── components/
    │   └── ContentViewers.tsx            # 旧式内容查看器 (兼容 ARTICLE/DIALOGUE/MEMORIZE/EXERCISE)
    ├── edit/                             # 课程编辑器 (仅 isOwner 可访问)
    │   ├── page.tsx                      # Server: 所有权校验, 预取 course + chapters + items
    │   ├── CourseEditClient.tsx          # Client: 三栏布局编排
    │   ├── CourseSidebarTree.tsx         # 左栏: 课程/章节/课文树
    │   ├── CourseMetaEditor.tsx          # 中栏顶部: 课程元信息 (title/desc/language/visibility)
    │   └── LessonContentEditor.tsx       # 中栏主体: 单课内容编辑 (article/dialogue/vocab/grammar/exercises)
    └── lesson/
        └── [itemId]/
            ├── page.tsx                  # Server: 预取 lesson, 权限校验
            ├── LessonViewClient.tsx      # Client: 渲染课文 (含 ClickableWords 查词)
            └── DictionaryModal.tsx       # Client: 词查询弹窗 (非新页面)
```

课程编辑器与课文页的详细交互见 [feature-pages.md](./feature-pages.md)。

## 4 种渲染模式

### 模式 1: 纯 Client Component

页面标记 `"use client"`,所有逻辑在客户端处理。

- translator, srt-player, text-speaker (高频交互)
- login, signup, forgot-password, reset-password (表单)
- settings

### 模式 2: Server→Client 委托 (最常用)

Server page 获取数据,传给同目录的 Client 子组件。

```
route/
  page.tsx          # Server: getCurrentUserId() + actionGetData()
  SomeClient.tsx    # Client: 接收 initialData prop
```

适用: dictionary, explore, explore/[id], favorites, decks, decks/[deck_id], memorize, reading, alphabet, **courses, courses/[id], courses/[id]/edit, courses/[id]/lesson/[itemId]**

### 模式 3: 纯 Server Component

完全在服务端渲染,无客户端交互。

- 首页, 用户资料, following, followers

### 模式 4: 重定向/操作

执行操作后重定向。

- logout (signOut → redirect /login)
- profile (redirect /users/{username})
- not-found

## 同目录组件约定

页面专用 Client 组件放在同目录下,不提取到 `src/components/`:

- `decks/[deck_id]/`: InDeck, CardItem, AddCardModal, EditCardModal
- `decks/`: DeckCard (SortableDeckCard 包装)
- `dictionary/`: DictionaryClient, DictionaryEntry, NormalMode, ReadingMode
- `explore/`: ExploreClient; `explore/[id]/`: ExploreDetailClient
- `memorize/`: Memorize, MemorizeCard
- `text-speaker/`: SaveList
- `users/[username]/`: DeleteAccountButton
- `courses/`: CoursesClient
- `courses/[id]/`: CourseDetailClient
- `courses/[id]/edit/`: CourseEditClient, CourseSidebarTree, CourseMetaEditor, LessonContentEditor
- `courses/[id]/lesson/[itemId]/`: LessonViewClient, DictionaryModal

命名: `{Feature}Client.tsx` (列表页) 或 `{Feature}.tsx` (功能组件)

## 认证保护模式

### Server Page / Action

调 `getCurrentUserId()` (`@/modules/shared/action-utils`)。**两种处理:**

1. **强制登录页** (decks/favorites/translator/dictionary 等): 未认证时 `redirect("/login")`
2. **公开访问页** (courses/explore/alphabet): 不重定向,把 `isLoggedIn` 传给 Client

```typescript
const userId = await getCurrentUserId();
const publicCourses = await actionGetPublicCourses();
return <CoursesClient initialPublicCourses={publicCourses} isLoggedIn={!!userId} />;
```

> **courses 列表页不再 redirect** — 公开访问允许匿名浏览。Client 按 `isLoggedIn` 显示 "My Courses"/"Enrolled" 标签。详见 [config-and-auth.md](./config-and-auth.md) 公开访问策略。

### Client Page

`authClient.useSession()` 获取登录态。

### 详情页权限

```typescript
const course = await actionGetCourseById({ id });
const isOwner = course.userId === userId;
const isPublic = course.visibility === "PUBLIC";
if (!isOwner && !isPublic) notFound();
```

`/courses/[id]/edit` 仅 `isOwner` 可访问 (Server page 内所有权校验,失败 notFound)。

## i18n Namespace 映射

| Namespace | 页面 |
|-----------|------|
| `home` | 首页, srt-player |
| `auth` | login, signup, forgot-password, reset-password |
| `translator` | translator |
| `dictionary` | dictionary |
| `srt_player` | srt-player |
| `text_speaker` | text-speaker |
| `alphabet` | alphabet |
| `explore` | explore |
| `exploreDetail` | explore/[id] |
| `favorites` | favorites |
| `decks` | decks |
| `deck_id` | decks/[deck_id] |
| `memorize` | memorize (含嵌套: `memorize.deck_selector`, `memorize.review`) |
| `user_profile` | users/[username] |
| `follow` | following, followers |
| `settings` | settings |
| `navbar` | Navbar (全局) |

> 课程模块目前**无 i18n namespace**,字符串硬编码英文 (管理员功能,后续国际化)。

## 共享 UI 组件

| 组件 | 消费者 |
|------|--------|
| PageLayout + PageHeader | 几乎所有 (learn) 页面 |
| CardList | explore, favorites, decks |
| LanguageSelector | translator, dictionary |
| LocaleSelector | Navbar |
| SpeakButtons | 凡需 TTS 的页面 (courses lesson, dictionary, memorize) |

> 组件详情见 [components-and-design-system.md](./components-and-design-system.md)。

## 关键数据流

### 课程列表 (`/courses`)

```
page.tsx (Server): getCurrentUserId (nullable) → actionGetPublicCourses
  → CoursesClient(initialPublicCourses, isLoggedIn)
CoursesClient: tab==="explore" → actionSearchPublicDecks;
              tab==="mine" → actionGetMyCourses;
              tab==="enrolled" → actionGetEnrolledCourses
```

### 课程详情 (`/courses/[id]`)

```
page.tsx (Server): actionGetCourseById + actionGetChaptersWithItems → isOwner||isPublic 校验
  → CourseDetailClient(course, chapters, isOwner, currentUserId)
CourseDetailClient: 单 item 章节折叠为单链接; 多 item 显示章节头+items 列表; isOwner 显示 "Edit"
```

### 课程编辑 (`/courses/[id]/edit`)

```
page.tsx (Server): 所有权校验 → 预取 course + chapters + items
  → CourseEditClient(course, chapters)
CourseEditClient: CourseSidebarTree (左:导航选 course/chapter/lesson)
                + CourseMetaEditor (中上:课程元信息)
                + LessonContentEditor (中下:选中 lesson 的内容编辑)
```

### 课文学习 (`/courses/[id]/lesson/[itemId]`)

```
page.tsx (Server): actionGetChapterItem → 权限校验
  → LessonViewClient(lesson, courseTitle, courseLanguage)
LessonViewClient: useAudioPlayer → 渲染 article/dialogue/vocab/grammar/exercises
                → ClickableWords (span onClick → setDictWord)
                → dictWord 弹出 <DictionaryModal word={...} />
```

### 牌组详情 (`/decks/[deck_id]`)

Server: `getCurrentUserId` → `actionGetDeckById` → `InDeck(deckId, isReadOnly)`
InDeck: `actionGetCardsByDeckId` → CardItem 列表 → AddCardModal/EditCardModal

### 牌组管理 (`/decks`)

```
page.tsx (Server): getCurrentUserId → redirect if null → DecksClient(userId)
DecksClient: 两标签
  - "我的牌组" (myDecks = decks.filter(d => !d.source))
  - "课程牌组" (courseDecks = decks.filter(d => d.source === "course"))
```

> Deck.source 字段区分用户自建 vs 课程派生。详见 [data-model.md](./data-model.md)。

### 记忆模式 (`/memorize`)

Server: `getCurrentUserId` → `actionGetDeckById` → 所有权/公开校验 (`isOwner || isPublic`) → `Memorize(deckId, deckName)`。**公开牌组无需登录即可访问**。
Memorize: `useMemorizeCards` → `useBatchedCards` (排除 hidden 卡片,hash 缓存 + stale-while-revalidate) → 2 种学习模式 + 翻转/听写/卡片模式切换。

### 卡片缓存 (`useBatchedCards` + `lib/browser/card-cache.ts`)

deck 详情页和 memorize 页共用。zustand 内存缓存 + 服务端 hash 校验:

1. **首次挂载**: 批量拉取全部卡片 (BATCH_SIZE=200),存 zustand 缓存 (`hash = ${total}:${lastModified}`)
2. **再次挂载** (deck ↔ memorize 切换): 瞬间显示缓存 → 拉轻量 hash (`actionGetCardHash`: count + max updatedAt) → 一致则跳过完整拉取
3. **缓存失效**: 增删改/reorder 改变 `updatedAt` → 下次 hash 校验检测到 → 触发完整拉取。无需手动 invalidate

### 公开探索 (`/explore`)

Server: `actionGetPublicDecks` → `ExploreClient(initialPublicDecks)`
ExploreClient: `actionSearchPublicDecks` (搜索), `actionToggleDeckFavorite` (收藏)
