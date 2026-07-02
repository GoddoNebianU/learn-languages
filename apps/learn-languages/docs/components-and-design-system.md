# 组件与设计系统

两层组件:**设计原语** (`src/design-system/`,CVA 基础组件) 和**业务组件** (`src/components/`,布局/UI/关注系统/共享 TTS)。

> 页面如何使用这些组件见 [pages-and-routing.md](./pages-and-routing.md) 与 [feature-pages.md](./feature-pages.md);SpeakButtons 涉及的 TTS 缓存机制见 [ai-and-cache.md](./ai-and-cache.md)。

## 业务组件 `src/components/`

非设计原语,非页面专属组件 (页面专属组件随 page.tsx 放置)。

### 结构

```
components/
├── layout/
│   ├── Navbar.tsx          # Server, 主导航, capability 驱动链接显示
│   ├── NavSession.tsx      # Client, 登录态导航项
│   ├── MobileMenu.tsx      # Client, 响应式汉堡菜单
│   └── LanguageSettings.tsx # Client, 学习语言/UI 语言切换
├── follow/
│   ├── FollowButton.tsx    # Client, 关注/取关切换
│   ├── FollowStats.tsx     # Client, 粉丝/关注数 + 链接
│   └── UserList.tsx        # Client, 粉丝/关注列表
├── ui/
│   ├── PageLayout.tsx      # Server OK, 居中卡片/全宽/全屏变体
│   ├── PageHeader.tsx      # Server OK, 页面标题 + 副标题
│   ├── CardList.tsx        # Client, 牌组列表 + 收藏切换
│   ├── LanguageSelector.tsx # Client, 语言对下拉
│   └── SpeakButtons.tsx    # Client, **统一 TTS 组件 (项目唯一)**
├── capability-hydrator.tsx # Client, Server→Client 能力注入 Zustand
├── theme-provider.tsx      # Client, CSS 自定义属性主题上下文
└── density-provider.tsx    # Client, 密度模式上下文 (comfortable/compact)
```

### SpeakButtons — 统一 TTS 组件

`src/components/ui/SpeakButtons.tsx` — **项目唯一的 TTS UI**,所有需要朗读的地方都用它。两个 IconButton:

```tsx
interface SpeakButtonsProps {
  text: string;
  playOrReplay: (text: string) => Promise<void>;
  regenerate: (text: string) => Promise<void>;
  isLoading: boolean;
  size?: number;
  className?: string;
}

export function SpeakButtons({ text, playOrReplay, regenerate, isLoading, size = 16 }: SpeakButtonsProps) {
  return (
    <span className="inline-flex items-center gap-0.5">
      <IconButton onClick={() => playOrReplay(text)} loading={isLoading} aria-label="Play audio">
        <Volume2 size={size} />
      </IconButton>
      <IconButton onClick={() => regenerate(text)} disabled={isLoading} aria-label="Regenerate audio">
        <RefreshCw size={size - 2} />
      </IconButton>
    </span>
  );
}
```

**调用方** (全部用共享 `useAudioPlayer`):

| 调用方 | 场景 | 备注 |
|--------|------|------|
| courses `LessonViewClient` | article / dialogue / vocabulary / grammar 段落朗读 | 每段一个 SpeakButtons |
| dictionary `NormalMode` | 词条标准形式 + 每个 entry 朗读 | `DictionaryEntry` 转发 |
| dictionary `ReadingMode` | 同 NormalMode | |
| memorize `MemorizeCard` | 单词 + 例句朗读 | Memorize 持有 hook,props 传入 |

**标准调用模式**:

```tsx
const { speak, playOrReplay, isLoading } = useAudioPlayer();

<SpeakButtons
  text={word}
  playOrReplay={playOrReplay}
  regenerate={speak}
  isLoading={isLoading}
/>
```

> `useAudioPlayer` 的缓存分层 (speak 默认 true / playOrReplay 默认 false) 详见 [ai-and-cache.md](./ai-and-cache.md) "TTS 缓存与 useAudioPlayer"。

### 其它可复用组件 (页面内但跨场景)

以下组件虽然定义在页面目录 (非 `src/components/`),但属于可复用的业务模式,新功能可参考:

**DictionaryModal** — `src/app/(learn)/courses/[id]/lesson/[itemId]/DictionaryModal.tsx` (99 行)

课文页内的查词弹窗组件 (不是新页面)。点击 `ClickableWords` 中的单词时弹出,调 `actionLookUpDictionary` (走 AI 缓存),显示标准形式 + 词条 (ipa/partOfSpeech/definition/example)。点遮罩或 X 关闭。详见 [feature-pages.md](./feature-pages.md) Courses 章节。

```tsx
<DictionaryModal word={dictWord} queryLang={ql} defLang={dl} onClose={() => setDictWord(null)} />
```

**DeckCard** — `src/app/(learn)/decks/DeckCard.tsx` (242 行)

从 DecksClient 提取的牌组条目组件,导出两个:
- `SortableDeckCard`: `@dnd-kit/sortable` 包装,加 GripVertical 拖拽手柄,转发到 DeckCard
- `DeckCard`: 牌组行 UI (名称/visibility badge/卡片数) + 操作 IconButton (公开切换/重命名/删除) + 两个 Modal (重命名/删除确认,删除需输入牌组名二次确认)

```tsx
<SortableDeckCard deck={deck} onUpdateDeck={handleUpdate} onDeleteDeck={handleDelete} />
```

> 这两个组件目前只为单一页面服务,放在页面目录遵循"页面专属组件随 page.tsx 放置"约定。如果未来出现跨页复用需求,再提取到 `src/components/`。

### 查找位置

| 任务 | 位置 | 备注 |
|------|------|------|
| 修改导航栏 | `layout/Navbar.tsx` | Server Component, 需 session 则委托 NavSession |
| 添加登录态 UI | `layout/NavSession.tsx` | 所有依赖 session 的导航项 |
| 关注功能 UI | `follow/` | FollowButton/FollowStats/UserList |
| 页面布局包装 | `ui/PageLayout.tsx` | 三种变体, 多数页面使用 |
| 语言选择 | `ui/LanguageSelector.tsx` | 学习语言对, 非界面语言 |
| 界面语言切换 | `layout/LanguageSettings.tsx` | UI locale (cookie) + 学习语言切换 |
| **TTS 朗读按钮** | `ui/SpeakButtons.tsx` | **项目唯一**, 不要新造内联按钮 |
| 能力注入 | `capability-hydrator.tsx` | Server 数据 → Zustand 客户端。详见 [config-and-auth.md](./config-and-auth.md) |
| 主题切换 | `theme-provider.tsx` | CSS 变量 + localStorage |
| 密度切换 | `density-provider.tsx` | comfortable/compact 模式 |

### 约定

- 导入设计原语: `@/design-system/button`, `@/design-system/card` 等
- Server/Client: Navbar 是 Server, 需交互/状态/hooks 的用 Client
- 页面专属组件 (如 srt-player/components/, courses/[id]/edit/) 不放此处,随页面放置
- `capability-hydrator.tsx` 必须在 layout 层渲染,确保客户端能力状态可用
- `theme-provider.tsx` 提供 CSS 变量上下文, 主题预设定义在 `@/shared/theme-presets`
- `density-provider.tsx` 与 theme-provider 平级。`<html data-density="compact">` 触发 `compact:` Tailwind variant + token 覆盖
- root `layout.tsx` 用 `<main className="bg-primary-500 min-h-[var(--page-min-h)]">` 包装 `{children}`, 确保所有路由 (含 `loading.tsx`) 继承动态主题色, 切页时无白屏闪烁
- **AudioProgressBar 不存在**——`useAudioPlayer` 暴露 `currentTime`/`duration`/`seek` 状态,但项目内未提取成独立进度条组件,需进度条的页面 (text-speaker) 直接用 `<Range>` 设计原语内联

---

## 设计系统 `src/design-system/`

基于 CVA 的可复用 UI 组件库。20 个文件, 平铺在目录下 (无子目录)。`_shared.ts` 存放跨组件共享的 CVA 常量。所有组件使用 Lucide React 图标 (非内联 SVG)。

### 组件列表

| 组件 | 文件 | 说明 |
|------|------|------|
| Button | `button.tsx` | primary / light / danger / ghost / outline, forwardRef, loading + aria-busy |
| IconButton | `icon-button.tsx` | 图标按钮 (shape: default/round, tone: default/muted/danger), forwardRef, loading |
| Badge | `badge.tsx` | neutral/info/success/warning/error, size: sm/md/lg |
| LinkButton | `link-button.tsx` | 文字链接按钮, forwardRef |
| Card, CardBody | `card.tsx` | 卡片容器, forwardRef |
| Field | `field.tsx` | 表单字段包装器 (label/errorText/helperText, 自动 htmlFor/id/aria) |
| Switch | `switch.tsx` | role=switch, aria-checked |
| Input | `input.tsx` | forwardRef |
| Select | `select.tsx` | forwardRef |
| Textarea | `textarea.tsx` | forwardRef, size 变体 |
| Range | `range.tsx` | 范围滑块, forwardRef |
| Progress | `progress.tsx` | 进度条 (variant 色, indeterminate) |
| Spinner | `spinner.tsx` | 加载指示器 (size px, role=status) |
| Alert | `alert.tsx` | 提示横幅 (info/success/warning/error), role=alert |
| Skeleton | `skeleton.tsx` | 骨架屏 |
| VStack, HStack | `stack.tsx` | 堆叠布局 |
| Container | `container.tsx` | 容器 (size + padding 变体) |
| Table, THead, TBody, TR, TH, TD | `table.tsx` | 表格组件族 |
| Modal | `modal.tsx` | 模态框 (条件 aria-labelledby) |
| OverflowDropdown | `overflow-dropdown.tsx` | 溢出下拉 (triggerAriaLabel 可配) |
| — (内部) | `_shared.ts` | 共享: focusRing / disabledStyles / transition / fieldVariants |

### Button 变体

`variant`: `primary` (实心主色) / `light` (浅灰) / `danger` (红色实心) / `ghost` (透明) / `outline` (描边)。布尔变体: `pill` (圆角胶囊), `fullWidth` (全宽), `selected` (ring 高亮), `loading` (spinner + aria-busy)。

```tsx
<Button variant="primary">主操作</Button>
<Button variant="danger">删除</Button>
<Button variant="ghost">取消</Button>
<Button variant="light" selected>选中态</Button>
<Button variant="primary" loading>保存中</Button>
```

### Field 表单包装器

自动关联 label ↔ input (`htmlFor` / `id`), 接管 `aria-invalid` / `aria-describedby`, 渲染 required 指示符和错误/辅助文案。

```tsx
import { Field } from "@/design-system/field";

<Field label="邮箱" required errorText="格式不正确">
  <Input type="email" />
</Field>
```

### Switch 开关

`role="switch"` + `aria-checked`。

```tsx
import { Switch } from "@/design-system/switch";
<Switch checked={enabled} onCheckedChange={setEnabled} />
```

### Spinner 加载指示器

`role="status"` + `aria-label`, 替代临时 `<Loader2 className="animate-spin">`。

```tsx
import { Spinner } from "@/design-system/spinner";
<Spinner size={20} />
<Spinner size={16} className="text-primary-500" />
```

### Alert 提示横幅

`role="alert`, variant 提供语义色, 替代临时 `<div className="rounded-lg border-2 ...">`。

```tsx
import { Alert } from "@/design-system/alert";
<Alert variant="warning">
  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
  <div className="flex-1">内容</div>
</Alert>
```

### Table 表格组件族

替代原生 `<table>`, 统一 `border-collapse`/边框/内边距/字号。需要 `overflow-x-auto` 外层包裹。

```tsx
import { Table, THead, TBody, TR, TH, TD } from "@/design-system/table";

<Table>
  <THead><TR><TH scope="col">列名</TH></TR></THead>
  <TBody>{rows.map((r) => <TR key={r.id}><TD>{r.name}</TD></TR>)}</TBody>
</Table>
```

### 共享样式 `_shared.ts`

所有交互组件引用 `focusRing` / `disabledStyles` / `transition` 确保一致。表单组件 (Input/Select/Textarea) 共享 `fieldVariants` (variant/size/error)。

### 导入方式

```tsx
import { Button } from "@/design-system/button";
import { IconButton } from "@/design-system/icon-button";
import { LinkButton } from "@/design-system/link-button";
```

### CVA 使用模式

```tsx
const componentVariants = cva("base-classes", {
  variants: { variant: { ... }, size: { ... } },
  compoundVariants: [{ variant: "filled", error: true, className: "..." }],
  defaultVariants: { variant: "default", size: "md" },
});
export type Variant = VariantProps<typeof componentVariants>["variant"];
className={cn(componentVariants({ variant, size }), className)}
```

`compoundVariants` 用于: input (filled+error), select (filled+error, filled+size), textarea (filled+error)。

### cn 工具函数

```tsx
import { cn } from "@/utils/cn";
```

### 图标规范

- 使用 Lucide React (`import { X } from "lucide-react"`)
- 禁止内联 `<svg>` (Navbar GithubIcon 是唯一例外)
- 图标按钮使用 `IconButton` 组件, 非 `<button>` + SVG
- 加载指示器使用 `Spinner` 组件, 模态框关闭用 `<X>`, 下拉选择用 `<ChevronDown>` (Button/IconButton 内部 loading 仍用 Loader2)

### 密度模式 (Compact Design System)

项目支持两套密度: **compact** (默认, 高密度, 列表/网格优先) 和 **comfortable** (卡片式)。用户在 `/settings` 切换。

**切换机制** (`density-provider.tsx` + `globals.css`):
- `<html data-density="compact">` 属性切换 (非 inline style)
- localStorage `"density-mode"`, 默认 `"compact"`
- `@custom-variant compact` 启用 `compact:` 前缀

**Token 层** (全局自动生效, 零组件迁移) — 在 `[data-density="compact"]` 下覆盖:
- `--spacing`: 0.25rem → 0.1875rem (全站 `p-*`/`gap-*`/`m-*` 按比例收紧 25%)
- `--text-*`: 整体下移一档 (必须同时覆盖 `--text-*` 和 `--text-*--line-height` 对)
- `--radius-*`: 下移一档 (更锐利圆角)
- 覆盖块在 `globals.css` 中为**非分层 CSS** (unlayered), 优先级高于 `@layer theme`

**结构层** (`compact:` variant 逐文件修) — 已应用的页面:

| 文件 | compact: 效果 |
|---|---|
| `ui/CardList.tsx` | 去掉 384px 天花板 (`compact:max-h-none`) |
| `ui/PageLayout.tsx` | 宽度从 max-w-2xl → max-w-7xl |
| `(learn)/explore/ExploreClient.tsx` | 移动端 2 列, XL 6 列, 去截断 |
| `(learn)/decks/DecksClient.tsx` | 行标题 2 行不截断 |
| `(learn)/favorites/FavoritesClient.tsx` | 同上 |
| `(learn)/decks/[deck_id]/CardItem.tsx` | 长文本横向滚动 |
| `(learn)/memorize/MemorizeCard.tsx` | 固定 h-[50dvh] → 内容驱动高度 |
| `(learn)/translator/page.tsx` | 固定 h-64 面板 → 内容驱动高度 |

添加 `compact:` 类时,只增不改 comfortable 行为:

```tsx
<div className="max-h-96 overflow-y-auto compact:max-h-none compact:overflow-visible">
```

### 添加新组件

1. 在 `src/design-system/` 创建 `{name}.tsx`
2. 使用 CVA 定义变体
3. 按需添加 `"use client"` (纯展示组件如 Container/Stack/Skeleton/Progress 不需要)
4. 导出组件、变体类型
5. 从 `@/utils/cn` 导入 cn
6. 如果有条件样式组合 (如 variant+error), 使用 compoundVariants
7. forwardRef 用于需要 ref 的表单组件 (Input, Select, Textarea, Range)
