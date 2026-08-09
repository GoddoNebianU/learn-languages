import z from "zod";

// 无自定义 email 消息：action 的 catch 块返回带 i18n 的
// 兜底文案，因此此处的任何 Zod message 都不会到达用户。Zod 默认的
// email 校验与 locale 无关。
export const schemaActionInputForgotPassword = z.object({
  email: z.string().email(),
});

export type ActionInputForgotPassword = z.infer<typeof schemaActionInputForgotPassword>;

export interface ActionOutputForgotPassword {
  success: boolean;
  message: string;
}
