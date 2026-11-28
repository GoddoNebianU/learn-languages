import { getLanguagesAi } from "@/modules/languages/ai";
import { requireActionUser } from "@/modules/languages/action-result";

/** 进程内 AI 服务的用户级日用量（settings/usage 页面）。 */
export async function actionGetUsage(): Promise<{
  success: boolean;
  message: string;
  data?: { used: number; limit: number; remaining: number };
}> {
  const userId = await requireActionUser();
  if (typeof userId !== "string") return userId;

  try {
    const usage = await getLanguagesAi().getUsage(userId);
    return {
      success: true,
      message: "OK",
      data: {
        used: usage.used,
        limit: usage.limit,
        remaining: Math.max(0, usage.limit - usage.used),
      },
    };
  } catch {
    return {
      success: false,
      message: "Usage unavailable",
      data: { used: 0, limit: 0, remaining: 0 },
    };
  }
}
