/**
 * auth schema 镜像守卫（无数据库）。
 *
 * `apps/server/prisma/auth/schema.prisma` 拥有 auth DDL；
 * `apps/server/prisma/languages/schema.prisma` 必须精确镜像五个 auth 模型
 * （User/Session/Account/Verification/AuthEvent）的 identity 列。
 * 关系字段（@relation / 模型类型）按设计允许两侧 diverge，比较时忽略。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const HOST_SCHEMA = path.join(ROOT, "apps/server/prisma/auth/schema.prisma");
const MIRROR_SCHEMA = path.join(
  ROOT,
  "apps/server/prisma/languages/schema.prisma",
);
const AUTH_MODELS = [
  "User",
  "Session",
  "Account",
  "Verification",
  "AuthEvent",
] as const;

interface ParsedSchema {
  models: Map<string, string[]>;
  modelNames: Set<string>;
}

function parseSchema(file: string): ParsedSchema {
  const source = fs.readFileSync(file, "utf8");
  const models = new Map<string, string[]>();
  for (const match of source.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\n\}/g)) {
    const name = match[1];
    const body = match[2] ?? "";
    const fields = body
      .split("\n")
      .map((line) => line.trim())
      .filter(
        (line) =>
          line !== "" && !line.startsWith("@@") && !line.startsWith("//"),
      );
    models.set(name, fields);
  }
  return { models, modelNames: new Set(models.keys()) };
}

function identityFields(fields: string[], modelNames: Set<string>): string[] {
  return fields
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => {
      if (line.includes("@relation")) return false;
      const [fieldName, typeToken] = line.split(" ");
      if (!fieldName || !typeToken) return false;
      const type = typeToken.replace(/[[\]?]/g, "");
      return !modelNames.has(type);
    })
    .sort();
}

function main(): void {
  const host = parseSchema(HOST_SCHEMA);
  const mirror = parseSchema(MIRROR_SCHEMA);
  const modelNames = new Set([...host.modelNames, ...mirror.modelNames]);
  const failures: string[] = [];

  for (const model of AUTH_MODELS) {
    const hostFields = host.models.get(model);
    const mirrorFields = mirror.models.get(model);
    if (!hostFields) {
      failures.push(`auth: model ${model} missing`);
      continue;
    }
    if (!mirrorFields) {
      failures.push(`languages mirror: model ${model} missing`);
      continue;
    }

    const a = identityFields(hostFields, modelNames);
    const b = identityFields(mirrorFields, modelNames);
    const onlyHost = a.filter((field) => !b.includes(field));
    const onlyMirror = b.filter((field) => !a.includes(field));
    if (onlyHost.length > 0)
      failures.push(`${model}: only in auth → ${onlyHost.join(", ")}`);
    if (onlyMirror.length > 0)
      failures.push(`${model}: only in languages → ${onlyMirror.join(", ")}`);
  }

  if (failures.length > 0) {
    console.error(`FAIL: auth schema mirror drift (${failures.length}):`);
    for (const failure of failures) console.error(`  ✗ ${failure}`);
    process.exit(1);
  }

  console.log(
    "PASS: auth schema mirror matches (5 models, identity fields only).",
  );
}

main();
