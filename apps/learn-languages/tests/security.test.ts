import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

function walk(dir: string, out: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "generated") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.ts$/.test(entry.name)) out.push(full);
  }
}

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

function allServerActionFiles(): string[] {
  const files: string[] = [];
  walk("src", files);
  return files.filter((f) => {
    const src = fs.readFileSync(f, "utf8");
    return src.startsWith('"use server"') || src.startsWith("'use server'");
  });
}

const AUTH_PATTERNS = [
  "getCurrentUserId",
  "checkCourseOwnership",
  "checkChapterOwnership",
  "checkChapterItemOwnership",
  "checkDeckOwnership",
  "checkDeckAccess",
  "serviceCheckOwnership",
  "getApiUserId",
  "callAI",
  "requireUserId",
  "requireAdmin",
];

const PUBLIC_MARKER = "// @public";

describe("security invariants", () => {
  describe("every server action has auth (or // @public)", () => {
    it("all exported functions in 'use server' files call an auth pattern or are marked @public", () => {
      const files = allServerActionFiles();
      const violations: string[] = [];

      for (const filePath of files) {
        const src = fs.readFileSync(filePath, "utf8");
        const lines = src.split("\n");
        const fnRegex = /export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g;
        let match: RegExpExecArray | null;

        while ((match = fnRegex.exec(src)) !== null) {
          const fnName = match[1];
          let lineNum = 1;
          for (let i = 0; i < match.index; i++) if (src[i] === "\n") lineNum++;

          const prevLine = lines[lineNum - 2]?.trim() ?? "";
          if (prevLine === PUBLIC_MARKER) continue;

          const bodyLines = lines.slice(lineNum - 1, lineNum + 20).join("\n");
          const hasAuth = AUTH_PATTERNS.some((p) => bodyLines.includes(p));
          if (!hasAuth) {
            violations.push(`${path.relative(process.cwd(), filePath)}:${lineNum} ${fnName}()`);
          }
        }
      }

      expect(violations, `Missing auth:\n${violations.join("\n")}`).toEqual([]);
    });
  });

  describe("all AI actions use callAI gateway", () => {
    it("action files importing AI services must also import callAI", () => {
      const files: string[] = [];
      walk("src", files);
      const actionFiles = files.filter((f) => f.includes("-action.ts") || f.includes("ai/tts.ts"));

      const violations: string[] = [];
      for (const filePath of actionFiles) {
        const src = fs.readFileSync(filePath, "utf8");
        const importsAI = [
          "@/lib/ai/dictionary/",
          "@/lib/ai/translator/",
          "@/lib/ai/tts",
          "@/lib/ai/llm",
        ].some((p) => src.includes(p));
        if (!importsAI) continue;
        if (!src.includes("callAI")) {
          violations.push(path.relative(process.cwd(), filePath));
        }
      }

      expect(violations, `Missing callAI:\n${violations.join("\n")}`).toEqual([]);
    });
  });

  describe("rate limiting counts all 6 AI operations", () => {
    it("learn-ai AI_ACTIONS covers every operation incl. explain", () => {
      const src = readSrc("../../apps/learn-ai/src/modules/rate-limit/rate-limit-service.ts");
      const actions = [
        "translator.translate",
        "dictionary.lookup",
        "tts.synthesize",
        "translator.gen_ipa",
        "translator.gen_language",
        "explain.text",
      ];
      for (const action of actions) {
        expect(src, `rate limit missing action: ${action}`).toContain(`"${action}"`);
      }
    });
  });

  describe("schema has no bare foreign keys", () => {
    it("Card.deckId has a relation with onDelete", () => {
      const src = readSrc("prisma/schema.prisma");
      const cardBlock = src.match(/model Card \{[\s\S]*?\n\}/);
      expect(cardBlock).toBeTruthy();
      expect(cardBlock![0]).toContain("deck");
      expect(cardBlock![0]).toContain("onDelete: Cascade");
    });
  });

  describe("all API GET routes check ownership or visibility", () => {
    it("decks/[id]/cards GET checks deck visibility for non-owners", () => {
      const src = readSrc("src/app/api/v1/decks/[id]/cards/route.ts");
      expect(src).toContain("visibility");
      expect(src).toContain("PUBLIC");
    });
  });
});
