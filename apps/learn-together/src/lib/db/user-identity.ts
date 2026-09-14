import { identityPrisma } from "./index";

/**
 * 跨库用户身份批量加载器。
 *
 * 2026-08 拆库后业务库（lernu_together）没有用户行，业务表的 userId 只是
 * 字符串列（无 FK）。需要展示用户信息（name/username/image）时，用本函数
 * 批量从身份库（lernu，auth schema）取——一次 findMany，杜绝 N+1。
 */

export interface UserIdentity {
  id: string;
  name: string;
  username: string;
  image: string | null;
}

/** 批量读取用户身份，返回 Map<userId, identity>。已删除/不存在的用户不在结果中。 */
export async function loadUserIdentityMap(
  userIds: readonly (string | null | undefined)[]
): Promise<Map<string, UserIdentity>> {
  const ids = [...new Set(userIds.filter((id): id is string => id !== null && id !== undefined))];
  if (ids.length === 0) return new Map();
  // findmany-no-take: 按显式 id 列表 IN 查询，行数 = ids.length，有界
  const rows = await identityPrisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, username: true, image: true },
  });
  return new Map(rows.map((u) => [u.id, u]));
}
