# 拆库 runbook：learn-together 业务库独立（lernu_together）

**前置**：先执行 `scripts/db/rename-database-to-lernu.sql`（learn_languages → lernu），
并确认新代码已部署（本文件配套的 dual-client 改动）。

**目标拓扑**：

| 库             | schema          | 归属                            |
| -------------- | --------------- | ------------------------------- |
| lernu          | auth            | 身份（宿主 + 消费者只读）       |
| lernu          | learn-languages | learn-languages 业务（未拆）    |
| lernu_together | learn-together  | learn-together 业务（本次拆出） |

**为什么**：learn-together 的业务表（rooms/room_memberships/chat_messages/checkins）
迁到独立库，`prisma db push` 从此不可能碰 auth 表——auth 镜像移入
`prisma/identity.prisma`（只读、仅生成 identity client 供 better-auth session 校验）。

**代价（已接受）**：跨库 FK 不可能（Postgres 限制）。业务表的 userId/ownerId 降级为
普通字符串列 + 索引；宿主删除用户时不再有 ON DELETE SET NULL（当前宿主无账户删除
流程，实际影响为零；未来实现时由宿主回调或 app 级 sweep 清理）。

## 步骤（dev 与 prod 各执行一遍，dev 先行）

### 1. 在 lernu 库中先删除指向 auth.user 的 FK（dump 跨库引用会失败）

```sql
-- 连接到 lernu 库执行
DO $$
DECLARE
  fk record;
BEGIN
  FOR fk IN
    SELECT conrelid::regclass AS tbl, conname
    FROM pg_constraint
    WHERE connamespace = 'learn-together'::regnamespace
      AND contype = 'f'
      AND confrelid = 'auth.user'::regclass
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', fk.tbl, fk.conname);
  END LOOP;
END $$;
```

### 2. dump learn-together schema（含数据）并从 lernu 恢复进 lernu_together

```bash
pg_dump -n '"learn-together"' -Fc lernu -f /tmp/lt.dump
createdb lernu_together
pg_restore -d lernu_together /tmp/lt.dump
```

### 3. 验证

```bash
psql -d lernu_together -c '\\dt "learn-together".*'
psql -d lernu -c 'select count(*) from "learn-together".rooms'        # 旧库仍有数据（回滚兜底）
psql -d lernu_together -c 'select count(*) from "learn-together".rooms' # 新库数据一致
```

### 4. 部署新代码（dual-client）后，确认 room.lernu.cc 功能正常，再清旧 schema

```sql
-- 确认无误后执行（回滚点 = 重新 dump lernu_together 回 lernu）
DROP SCHEMA "learn-together" CASCADE;
```

## 回滚

1. `pg_dump -n '"learn-together"' -Fc lernu_together -f /tmp/lt-back.dump`
2. `pg_restore -d lernu /tmp/lt-back.dump`
3. 把 learn-together 的 DATABASE_URL 改回 lernu，重新部署旧镜像。
