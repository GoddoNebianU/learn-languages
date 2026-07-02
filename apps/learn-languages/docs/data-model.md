# 数据模型

Prisma schema 在 [`prisma/schema.prisma`](../prisma/schema.prisma)。PostgreSQL,生成器 `prisma-client` (`output: ../generated/prisma`),用 `prisma db push` 同步 (不用 migration)。本文是 schema 的导航地图,字段以代码为准。

## 实体关系总览

```
SystemConfig (单行 id=1)
   功能开关 + services JSON

User ──┬── Account (OAuth/credential)
       ├── Session
       ├── Verification (邮箱验证)
       │
       ├── Deck ──┬── Card ── CardMeaning ── CardExample
       │   │      └── DeckFavorite (反向)
       │   └── DeckFavorite (正向)
       │
       ├── Course ──┬── Chapter ── ChapterItem (loose FK → Deck via deckId)
       │            └── CourseEnrollment (反向)
       │
       ├── Follow (follower / following 双向自引用)
       ├── ApiKey
       └── ActivityLog (SetNull on delete)

AiCache (operation + cacheKey 唯一)
```

## 顶层模型

### SystemConfig — 系统配置单行表

```prisma
model SystemConfig {
  id          Int      @id @default(1)
  signup      Boolean  @default(true)
  userProfile Boolean  @default(true)
  social      Boolean  @default(true)
  email       Boolean  @default(true)
  services    Json     @default("{}")
}
```

4 个功能开关默认全开,详见 [config-and-auth.md](./config-and-auth.md)。`services` 存 LLM/TTS/SMTP 凭据 (apiKey 等),由 admin 面板热改。

### ActivityLog — 审计日志

```prisma
model ActivityLog {
  id         String   @id @default(cuid())
  userId     String?
  action     String
  entityType String?
  entityId   String?
  ip         String?
  userAgent  String?  @db.Text
  metadata   Json?
  createdAt  DateTime @default(now())
}
```

横切模块,由 `logActivity()` 统一写入。索引: userId / action / createdAt。详见 [architecture.md](./architecture.md) 的 `activity` 模块。

### ApiKey — REST API 凭据

```prisma
model ApiKey {
  id         String    @id @default(cuid())
  name       String
  keyHash    String    @unique
  keyPrefix  String
  userId     String
  lastUsedAt DateTime?
  expiresAt  DateTime?
  revokedAt  DateTime?
}
```

REST API (`/api/v1/*`) 用 Bearer API Key 认证。详见 [architecture.md](./architecture.md)。

## 用户与认证

### User

```prisma
model User {
  id              String   @id
  name            String
  email           String   @unique
  emailVerified   Boolean  @default(false)
  image           String?
  displayUsername String?
  username        String   @unique
  bio             String?
}
```

关联: `accounts` (OAuth/credential), `sessions`, `decks`, `deckFavorites`, `courses`, `courseEnrollments`, `followers`/`following` (Follow 双向), `activities`, `apiKeys`。

> 认证模式 (single/multi) 不影响 schema——单用户模式自动建一个 admin User,后续逻辑相同。详见 [config-and-auth.md](./config-and-auth.md)。

### Session / Account / Verification

better-auth 标准三件套,`onDelete: Cascade` 跟随 User。`Account` 持有 credential (`password` hash) 或 OAuth token。`Verification` 存邮箱验证 token。

## 牌组与卡片

```
Deck (id, name, userId, visibility, source?, sortOrder)
  └── Card (id, deckId, word, ipa?, queryLang, cardType, sortOrder, hidden)
        └── CardMeaning (id, cardId, partOfSpeech?, definition)
              └── CardExample (id, meaningId, example, translation?)
```

### Deck — 关键字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `visibility` | `PUBLIC \| PRIVATE` (enum) | 公开牌组可在 `/explore` 浏览 |
| `source` | `String?` | **`"course"` = 课程派生的牌组**; `null` = 用户自建。`/decks` 页按此分两标签 |
| `sortOrder` | `Int` | 拖拽排序字段,@dnd-kit 维护 |

> **Deck ↔ CourseItem 是松耦合**: `ChapterItem.deckId` 是普通 `Int?` 字段,**没有 Prisma 外键约束**。删除 ChapterItem 不会级联 Deck,删除 Deck 也不会清 deckId。应用层负责一致性。详见下文 "Deck-CourseItem 关系"。

### Card / CardMeaning / CardExample

- `Card.cardType`: `WORD | PHRASE | SENTENCE` (enum)
- `Card.queryLang`: 这个词所属语言 (TTS/词典查询用)
- `Card.ipa`: 音标,可空 (AI 生成时填充)
- `Card.hidden`: 隐藏后不出现在 memorize 页面,但仍存在于牌组
- 一张 Card 可有多个 CardMeaning (一词多义),每个 Meaning 可有多个 CardExample

### DeckFavorite

```prisma
@@unique([userId, deckId])
```

## 课程体系

```
Course (id, title, userId, visibility)
  └── Chapter (id, courseId, title, sortOrder)
        └── ChapterItem (id, chapterId, type, title, sortOrder, content JSON, deckId?)
              ↑ loose FK to Deck via deckId (integer, no constraint)

CourseEnrollment (@@unique([userId, courseId]))
```

### Course / Chapter

- 三级结构: Course → Chapter → ChapterItem
- `sortOrder` 由 repository 自动算 (`prisma.chapter.count`),无需客户端传
- `visibility`: PRIVATE 时仅作者可见,PUBLIC 时任何人可浏览详情

### ChapterItem — 关键字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `type` | `String` | `"LESSON"` (主用) / `"ARTICLE"` / `"DIALOGUE"` / `"MEMORIZE"` / `"EXERCISE"`。详见 [feature-pages.md](./feature-pages.md) |
| `content` | `Json` | LESSON 类型可含 `article`/`dialogue`/`vocabulary`/`grammar`/`exercises` 多个块 |
| `deckId` | `Int?` | **课程派生 Deck 的引用**。LESSON 的词汇表自动生成一个 `source="course"` 的 Deck,存词汇卡片 |

### ChapterItem.content (LESSON 类型)

形状定义在 `src/modules/course/course-repository-dto.ts` 的 `LessonContent` 接口:

```typescript
interface LessonContent {
  article?:    { body: string; translation?: string };
  dialogue?:   { lines: DialogueLine[] };
  vocabulary?: { items: VocabularyItem[] };
  grammar?:    { body: string };
  exercises?:  { questions: ExerciseQuestion[] };
}
```

应用层用 `parseLesson(content: unknown)` 安全解析 (无 `as any`)。

### CourseEnrollment

`@@unique([userId, courseId])` 保证一个用户对一门课程只报名一次。报名后用户在 "Enrolled" 标签看到该课程。

## 社交

### Follow

```prisma
model Follow {
  followerId  String
  followingId String
  @@unique([followerId, followingId])
}
```

User 模型上两个反向关系: `followers` ("UserFollowers") 和 `following` ("UserFollowing")。`onDelete: Cascade`。

## AI 缓存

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

5 个 operation: `translate`、`dictionary`、`ipa`、`language`、`tts`。详见 [ai-and-cache.md](./ai-and-cache.md)。

## Deck-CourseItem 关系 (松耦合)

**没有 Prisma 外键**。`ChapterItem.deckId` 是普通 `Int?`,不引用 `Deck.id` 作为外键。

设计原因:
- 课程删除章节时,关联 Deck 可保留 (用户继续复习已学词汇)
- Deck 删除时,ChapterItem 的 `deckId` 变成悬空引用,应用层在读取时容错处理

```typescript
if (lesson.deckId) {
  const deck = await actionGetDeckById({ deckId: lesson.deckId });
}
```

**含义**: 不要假设 `ChapterItem.deckId` 一定指向存在的 Deck。课程编辑器创建 LESSON 时会自动建一个 `source="course"` 的 Deck 并写入 `deckId`,但二者生命周期独立。

## 枚举

```prisma
enum Visibility { PUBLIC  PRIVATE }
enum CardType   { WORD    PHRASE   SENTENCE }
```

## 索引约定

- 所有外键字段都有 `@@index` (查询性能)
- 业务唯一约束用 `@@unique` (如 `DeckFavorite[userId,deckId]`、`Follow[followerId,followingId]`、`CourseEnrollment[userId,courseId]`)
- AiCache 的 `cacheKey` 是 `@unique` (upsert by key)

## schema 同步

```bash
DATABASE_URL=dev_db_url    pnpm prisma db push    # 先 push 开发库
DATABASE_URL=prod_db_url   pnpm prisma db push    # 再 push 生产库
```

> **git push 前必须 push 两个数据库** (`.env` 和 `.env.production`)。详见 [config-and-auth.md](./config-and-auth.md)。
