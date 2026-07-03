import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const GATEWAY_IMPORT = "callAI";
const AI_IMPORT_PATTERNS = [
  "@/lib/ai/dictionary/",
  "@/lib/ai/translator/",
  "@/lib/ai/reading/",
  "@/lib/ai/tts",
  "@/lib/ai/llm",
  "@/lib/ai/gateway",
];

function walk(dir: string, out: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "generated" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.ts$/.test(entry.name)) out.push(full);
  }
}

const files: string[] = [];
walk("src", files);

type Finding = { file: string; reason: string };
const findings: Finding[] = [];

for (const filePath of files) {
  if (!filePath.includes("-action.ts") && !filePath.includes("providers/tts.ts")) continue;

  const src = fs.readFileSync(filePath, "utf8");
  const importsAI = AI_IMPORT_PATTERNS.some((p) => src.includes(p));
  if (!importsAI) continue;

  const usesGateway = src.includes(GATEWAY_IMPORT);
  if (!usesGateway) {
    findings.push({
      file: path.relative(ROOT, filePath),
      reason: `imports AI service but does not use ${GATEWAY_IMPORT}()`,
    });
  }
}

if (findings.length > 0) {
  console.error(`FAIL: ${findings.length} file(s) import AI services without using callAI gateway:\n`);
  for (const f of findings) console.error(`  ${f.file}  — ${f.reason}`);
  console.error(`\nAll AI calls must go through callAI() in src/lib/ai/gateway.ts.`);
  console.error(`See AGENTS.md for the rule.`);
  process.exit(1);
}
console.log(`PASS: all AI action files use callAI gateway.`);
