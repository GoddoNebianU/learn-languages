/* ==========================================================================
 * error-states.tsx — 共享的错误边界 + 404 纯展示组件
 *
 * 各 app 创建自己的 app/error.tsx 和 app/not-found.tsx（Next.js 路由处理
 * 文件），委托给这些组件。共享组件从 `shared.Errors` 命名空间读取翻译，
 * 使字符串集中在 shared-business 的 message bundle 中。
 *
 * ErrorState 是客户端组件（Next.js 的 error.tsx 必须为 "use client"）。
 * NotFoundState 是服务端组件（Next.js 的 not-found.tsx 可以是 async）。
 * ========================================================================== */
import { Button } from "@goddonebianu/design-system/button";
import { Container } from "@goddonebianu/design-system/container";

/** 客户端错误边界主体。从 app/error.tsx 调用。 */
export function ErrorState({
  title,
  message,
  tryAgainLabel,
  onReset,
}: {
  title: string;
  message: string;
  tryAgainLabel: string;
  onReset: () => void;
}) {
  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">{message}</p>
        <Button variant="default" onClick={onReset}>
          {tryAgainLabel}
        </Button>
      </div>
    </Container>
  );
}

/** 服务端 404 主体。从 app/not-found.tsx 调用。 */
export function NotFoundState({
  title,
  description,
  goHomeLabel,
}: {
  title: string;
  description: string;
  goHomeLabel: string;
}) {
  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
        <Button variant="default" href="/">
          {goHomeLabel}
        </Button>
      </div>
    </Container>
  );
}
