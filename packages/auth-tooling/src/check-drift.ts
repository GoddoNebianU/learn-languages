/**
 * Auth schema 漂移守卫。防止消费者 `prisma db push` 静默删除 auth 表或
 * identity 列。auth schema 归宿主（learn-everything）所有；消费者在
 * schema.prisma 中镜像它，且绝不推送 auth DDL。
 *
 * 每次运行执行两项检查；任一失败即 exit 1：
 *   1. 表存在性：每个 auth-schema 表必须被某个
 *      `@@schema("auth")` 模型镜像——db push 会 DROP 任何未镜像的表（这正是
 *      `auth.authevent` 当初被静默丢失的原因）。
 *   2. identity 列：对 4 个 identity 模型（User/Session/Account/
 *      Verification）逐一比较标量的 name/type/nullability/default/uniqueness。
 *      relation 字段被忽略（各消费者的 back-relations 按设计存在差异）。
 *
 * DB：`pg_tables`（表集合）+ `information_schema.columns`/`pg_index`（列）。
 * Exit 0 = 一致；exit 1 = 漂移或错误。
 */
import "dotenv/config";
import * as fs from "node:fs";
import * as path from "node:path";
import { Client } from "pg";

const DEFAULT_SCHEMA_FILE = path.join(process.cwd(), "prisma/schema.prisma");
const AUTH_SCHEMA = "auth";

// 顺序固定，便于 diff 输出。映射 Prisma 模型名 → DB 表名。
const AUTH_MODELS: ReadonlyArray<{ model: string; table: string }> = [
  { model: "User", table: "user" },
  { model: "Session", table: "session" },
  { model: "Account", table: "account" },
  { model: "Verification", table: "verification" },
];

// Prisma 标量类型 → 规范化的 DB data_type token（与 Postgres + Prisma 7 默认值下的
// information_schema.columns.data_type 匹配）。
const SCALAR_TO_DB: Record<string, string> = {
  String: "text",
  Int: "integer",
  BigInt: "bigint",
  Float: "double precision",
  Decimal: "numeric",
  Boolean: "boolean",
  DateTime: "timestamp without time zone",
  Json: "json",
  Bytes: "bytea",
};

// 当存在 @db.X 修饰符时细化 dbType。仅映射本工作区中使用的
// 修饰符；未知修饰符保持基础映射不变。
const DB_MODIFIER_OVERRIDES: Record<string, string> = {
  Text: "text",
  Int: "integer",
  Int4: "integer",
  Int8: "bigint",
  Smallint: "smallint",
  Boolean: "boolean",
  Timestamptz: "timestamp with time zone",
  Timestamp: "timestamp without time zone",
  Json: "json",
  Jsonb: "jsonb",
};

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  default: string;
  unique: boolean;
}

// -----------------------------------------------------------------------------
// Schema 侧：解析 prisma/schema.prisma
// -----------------------------------------------------------------------------

function parseSchema(schemaFile: string): Map<string, Column[]> {
  const src = fs.readFileSync(schemaFile, "utf8");
  const out = new Map<string, Column[]>();

  for (const { model } of AUTH_MODELS) {
    const blockRe = new RegExp(`model\\s+${model}\\s*\\{([\\s\\S]*?)\\n\\}`);
    const m = blockRe.exec(src);
    if (!m) {
      throw new Error(`Model ${model} not found in ${schemaFile}`);
    }
    const body = m[1];

    if (!/@@schema\(\s*"auth"\s*\)/.test(body)) {
      throw new Error(
        `Model ${model} is missing @@schema("auth"); cannot treat it as an auth model.`,
      );
    }

    // 收集单列 @@unique(...) 条目。组合 @@unique 被
    // 有意忽略——identity 列仅涉及标量唯一性。
    const blockUniqueCols = new Set<string>();
    const blockUniqueRe = /@@unique\(\s*\[([^\]]+)\]\s*(?:,[^)]*)?\)/g;
    let bum: RegExpExecArray | null;
    while ((bum = blockUniqueRe.exec(body)) !== null) {
      const cols = bum[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (cols.length === 1) blockUniqueCols.add(cols[0]);
    }

    const cols: Column[] = [];
    for (const rawLine of body.split("\n")) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//") || line.startsWith("@@")) continue;

      // 字段行形状：  name Type?   @attr @attr ...
      // 跳过看起来不像字段声明的行。
      const fieldMatch = /^(\w+)\s+([\w.]+\??)(\s+|$)/.exec(line);
      if (!fieldMatch) continue;
      const [, name, typeRaw] = fieldMatch;

      // 列表类型（如 `Deck[]`）→ relation，跳过。
      if (typeRaw.endsWith("[]")) continue;
      // @relation → relation 字段，跳过。
      if (line.includes("@relation")) continue;

      const isNullable = typeRaw.endsWith("?");
      const baseType = typeRaw.replace(/\?$/, "").replace(/^.*\.(\w+)$/, "$1");
      // 仅 Prisma 标量类型算作 identity 列。此处的 Custom/Model
      // 类型会是缺少 @relation 的 relation（如 `User?`）。
      if (!(baseType in SCALAR_TO_DB)) continue;

      let dbType = SCALAR_TO_DB[baseType];
      const dbAttrMatch = /@db\.(\w+)/.exec(line);
      if (dbAttrMatch && dbAttrMatch[1] in DB_MODIFIER_OVERRIDES) {
        dbType = DB_MODIFIER_OVERRIDES[dbAttrMatch[1]];
      }

      // 提取 default。允许一层嵌套括号，使 `now()` 和
      // `autoincrement()` 完整往返。单独的 @updatedAt 不携带 DB
      // default（由 Prisma client 处理写入）。
      let def = "";
      const defMatch = /@default\(\s*((?:[^()]|\([^)]*\))*)\s*\)/.exec(line);
      if (defMatch) {
        def = normalizeSchemaDefault(defMatch[1]);
      }

      // 唯一性：标量 @unique、单列 @@unique，或 @id（PK 是唯一的）。
      const isUnique =
        /@unique\b/.test(line) ||
        blockUniqueCols.has(name) ||
        /@id\b/.test(line);

      cols.push({
        name,
        type: dbType,
        nullable: isNullable,
        default: def,
        unique: isUnique,
      });
    }
    out.set(model, cols);
  }
  return out;
}

function normalizeSchemaDefault(raw: string): string {
  const v = raw.trim();
  if (v === "now()") return "CURRENT_TIMESTAMP";
  if (v === "autoincrement()") return "__autoincrement__";
  // Prisma 字符串 default 写为 `"..."`；DB 转换为 `'<value>'::text`。
  const strMatch = /^"(.*)"$/.exec(v);
  if (strMatch) return `'${strMatch[1]}'`;
  // Boolean / numeric / enum-fallback 由 Postgres 原样输出。
  return v;
}

// 动态扫描（而非上方硬编码的 AUTH_MODELS）：将每个
// `@@schema("auth")` 模型解析为其 DB 表名，使表存在性检查能
// 捕获宿主新增、消费者尚未镜像的任何 auth 表。
function parseAuthTables(schemaFile: string): Set<string> {
  // 先剥离 Prisma // 注释：被注释掉的模型视为不存在。
  const stripped = fs
    .readFileSync(schemaFile, "utf8")
    .replace(/^[ \t]*\/\/.*$/gm, "");
  const tables = new Set<string>();

  const modelRe = /\bmodel\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
  let m: RegExpExecArray | null;
  while ((m = modelRe.exec(stripped)) !== null) {
    const body = m[2];
    if (!/@@schema\(\s*"auth"\s*\)/.test(body)) continue;
    const mapMatch = /@@map\(\s*"([^"]+)"\s*\)/.exec(body);
    tables.add(mapMatch ? mapMatch[1] : m[1].toLowerCase());
  }
  return tables;
}

// -----------------------------------------------------------------------------
// DB 侧：pg_tables（表集合）+ information_schema.columns + pg_index
// -----------------------------------------------------------------------------

interface DbState {
  columns: Map<string, Column[]>;
  tables: Set<string>;
}

async function fetchDbState(databaseUrl: string): Promise<DbState> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const tablesRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`,
      [AUTH_SCHEMA],
    );
    const tables = new Set(
      tablesRes.rows.map((r: { tablename: string }) => r.tablename),
    );

    const cols = await client.query(
      `SELECT table_name, column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
        WHERE table_schema = $1
        ORDER BY table_name, ordinal_position`,
      [AUTH_SCHEMA],
    );

    // 单列 UNIQUE 索引（覆盖 @unique 和 PK）。我们将任何
    // 单列唯一索引视为 `unique=true`，因为 identity 契约
    // 是「该列在 auth 宿主 DB 中唯一」。
    const uniq = await client.query(
      `SELECT c.relname AS table_name, a.attname AS column_name
         FROM pg_index i
         JOIN pg_class c       ON c.oid = i.indrelid
         JOIN pg_namespace n   ON n.oid = c.relnamespace
         JOIN pg_attribute a   ON a.attrelid = c.oid AND a.attnum = ANY(i.indkey)
        WHERE n.nspname = $1
          AND i.indisunique
          AND array_length(i.indkey::smallint[], 1) = 1`,
      [AUTH_SCHEMA],
    );

    const uniqueByTable = new Map<string, Set<string>>();
    for (const row of uniq.rows) {
      let set = uniqueByTable.get(row.table_name);
      if (!set) {
        set = new Set();
        uniqueByTable.set(row.table_name, set);
      }
      set.add(row.column_name);
    }

    const byTable = new Map<string, Column[]>();
    for (const row of cols.rows) {
      let arr = byTable.get(row.table_name);
      if (!arr) {
        arr = [];
        byTable.set(row.table_name, arr);
      }
      arr.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === "YES",
        default: normalizeDbDefault(row.column_default),
        unique:
          uniqueByTable.get(row.table_name)?.has(row.column_name) ?? false,
      });
    }
    return { columns: byTable, tables };
  } finally {
    await client.end();
  }
}

function normalizeDbDefault(raw: string | null): string {
  if (raw === null || raw === "") return "";
  // 剥离 PG 类型转换：`'foo'::text`、`false::boolean`、`0::numeric` 等。
  const stripped = raw.replace(/::[\w ]+(\([^)]*\))?/g, "").trim();
  if (/^now\(\)$/i.test(stripped) || /^current_timestamp$/i.test(stripped)) {
    return "CURRENT_TIMESTAMP";
  }
  if (stripped.startsWith("nextval(")) return "__autoincrement__";
  return stripped;
}

// -----------------------------------------------------------------------------
// 差异比对
// -----------------------------------------------------------------------------

function diffModel(
  model: string,
  schemaCols: Column[],
  dbCols: Column[],
): string[] {
  const schemaMap = new Map(schemaCols.map((c) => [c.name, c]));
  const dbMap = new Map(dbCols.map((c) => [c.name, c]));
  const names = new Set<string>([...schemaMap.keys(), ...dbMap.keys()]);
  const out: string[] = [];

  for (const name of names) {
    const s = schemaMap.get(name);
    const d = dbMap.get(name);
    if (!s) {
      out.push(
        `  ${model}.${name}: exists in DB only — auth mirror in schema.prisma is missing this identity column`,
      );
      continue;
    }
    if (!d) {
      out.push(
        `  ${model}.${name}: exists in schema.prisma only — DB auth.${model.toLowerCase()} is missing this column (a db push would drop it)`,
      );
      continue;
    }
    if (s.type !== d.type) {
      out.push(`  ${model}.${name}.type:     schema=${s.type} | db=${d.type}`);
    }
    if (s.nullable !== d.nullable) {
      out.push(
        `  ${model}.${name}.nullable: schema=${s.nullable} | db=${d.nullable}`,
      );
    }
    const sDef = s.default || "(none)";
    const dDef = d.default || "(none)";
    if (sDef !== dDef) {
      out.push(`  ${model}.${name}.default:  schema=${sDef} | db=${dDef}`);
    }
    if (s.unique !== d.unique) {
      out.push(
        `  ${model}.${name}.unique:   schema=${s.unique} | db=${d.unique}`,
      );
    }
  }
  return out;
}

function diffTables(
  schemaTables: Set<string>,
  dbTables: Set<string>,
): string[] {
  const out: string[] = [];
  for (const t of dbTables) {
    if (!schemaTables.has(t)) {
      out.push(
        `  auth.${t}: exists in DB only — consumer schema doesn't mirror it (a db push would DROP it)`,
      );
    }
  }
  for (const t of schemaTables) {
    if (!dbTables.has(t)) {
      out.push(
        `  auth.${t}: mirrored in schema.prisma but missing from DB — run the host auth migration first`,
      );
    }
  }
  return out;
}

// -----------------------------------------------------------------------------

export interface DriftCheckOptions {
  mode?: "host" | "consumer";
  /** 直连的 DB URL；默认 process.env.DATABASE_URL。 */
  databaseUrl?: string;
  /** 消费者侧 auth 镜像 schema 文件；默认 prisma/schema.prisma。 */
  schemaFile?: string;
}

export async function runDriftCheck(
  opts: DriftCheckOptions = {},
): Promise<void> {
  const mode = opts.mode ?? "consumer";
  const databaseUrl = opts.databaseUrl ?? process.env.DATABASE_URL;
  const schemaFile = opts.schemaFile ?? DEFAULT_SCHEMA_FILE;
  if (!databaseUrl) {
    console.error("FAIL: DATABASE_URL is not set (expected dev DB).");
    process.exit(1);
  }
  if (!fs.existsSync(schemaFile)) {
    console.error(`FAIL: schema file not found at ${schemaFile}`);
    process.exit(1);
  }

  const schemaCols = parseSchema(schemaFile);
  const schemaTables = parseAuthTables(schemaFile);
  const db = await fetchDbState(databaseUrl);

  const diffs: string[] = [];
  // 检查 1：表存在性漂移（整张表）。
  diffs.push(...diffTables(schemaTables, db.tables));
  // 检查 2：identity 列漂移（4 个 identity 模型的标量字段）。
  for (const { model, table } of AUTH_MODELS) {
    const s = schemaCols.get(model);
    if (!s) {
      diffs.push(`  ${model}: not parsed from schema.prisma`);
      continue;
    }
    const d = db.columns.get(table);
    if (!d || d.length === 0) {
      diffs.push(
        `  ${model}: table auth.${table} not found in DB — run the host auth migration first`,
      );
      continue;
    }
    diffs.push(...diffModel(model, s, d));
  }

  if (diffs.length > 0) {
    console.error(
      `FAIL: auth schema drift detected (${diffs.length} difference(s)). [mode: ${mode}]`,
    );
    console.error("");
    for (const line of diffs) console.error(line);
    console.error("");
    console.error(
      "Checked: table existence (all auth tables) + identity columns (relations ignored).",
    );
    console.error(`  schema: ${schemaFile}`);
    console.error(`  db:     ${databaseUrl} (schema "auth")`);
    console.error("");
    console.error(
      "Consumer rule: never push auth DDL. Refresh the mirror with `prisma db pull` first, then push consumer-owned tables only.",
    );
    process.exit(1);
  }

  console.log(
    `PASS: auth schema in sync — all auth tables mirrored and 4 identity models' columns match DB (relations ignored). [mode: ${mode}]`,
  );
}
