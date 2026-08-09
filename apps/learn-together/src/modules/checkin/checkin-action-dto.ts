import z from "zod";
import { generateValidator } from "@/utils/validate";

/** 可选 note 长度的硬上限（字符）。DB 列是 @db.Text（实际上无限）；这只是
 * 一个反滥用边界，使打卡 note 保持"简短描述"而非长文。 */
const NOTE_MAX_LEN = 5_000;

const roomIdSchema = z.string().min(1);

// ── submitCheckIn ────────────────────────────────────────────────────────────
//
// `slotStart`/`slotEnd` 以 ISO 字符串到达（客户端从 store.checkInDue 读取的
// Date 经 RSC flight 序列化）。`z.coerce.date()` 把它们解析回 Date 实例。
// `rating` 在这里校验 0..5（action 层守卫），并在 service 里再校验一次
//（纵深防御 —— 永远不信调用者）。
const schemaActionInputSubmitCheckIn = z.object({
  roomId: roomIdSchema,
  slotStart: z.coerce.date(),
  slotEnd: z.coerce.date(),
  rating: z.number().int().min(0).max(5),
  note: z.string().max(NOTE_MAX_LEN).nullable().optional(),
});
export type ActionInputSubmitCheckIn = z.infer<typeof schemaActionInputSubmitCheckIn>;
export const validateActionInputSubmitCheckIn = generateValidator(schemaActionInputSubmitCheckIn);

export type ActionOutputSubmitCheckIn = {
  success: boolean;
  message: string;
};
