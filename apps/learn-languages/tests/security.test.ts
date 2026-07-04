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
  "verifyAdminSession",
  "checkCourseOwnership",
  "checkChapterOwnership",
  "checkChapterItemOwnership",
  "checkDeckOwnership",
  "checkDeckAccess",
  "serviceCheckOwnership",
  "getApiUserId",
  "callAI",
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
      const actionFiles = files.filter(
        (f) => f.includes("-action.ts") || f.includes("ai/tts.ts"),
      );

      const violations: string[] = [];
      for (const filePath of actionFiles) {
        const src = fs.readFileSync(filePath, "utf8");
        const importsAI = [
          "@/lib/ai/dictionary/",
          "@/lib/ai/translator/",
          "@/lib/ai/reading/",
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
    it("rate-limit-service AI_ACTIONS includes reading", () => {
      const src = readSrc("src/modules/rate-limit/rate-limit-service.ts");
      expect(src).toContain("reading.translate");
    });

    it("gateway ACTIVITY_MAP has 6 entries", () => {
      const src = readSrc("src/lib/ai/gateway.ts");
      const ops = ["translate", "dictionary", "tts", "ipa", "language", "reading"];
      for (const op of ops) {
        expect(src, `gateway missing operation: ${op}`).toContain(`${op}:`);
      }
    });
  });

  describe("private course content is access-controlled", () => {
    it("actionGetChaptersByCourseId checks visibility or ownership", () => {
      const src = readSrc("src/modules/course/course-chapter-action.ts");
      expect(src).toContain("visibility");
      expect(src).toContain("PUBLIC");
    });

    it("actionGetChapterItems checks visibility or ownership", () => {
      const src = readSrc("src/modules/course/course-chapter-action.ts");
      const itemsFn = src.indexOf("export async function actionGetChapterItems");
      const afterFn = src.slice(itemsFn, itemsFn + 800);
      expect(afterFn).toContain("visibility");
      expect(afterFn).toContain("PUBLIC");
    });

    it("actionGetChapterItemById checks course ownership", () => {
      const src = readSrc("src/modules/course/course-chapter-action.ts");
      const itemFn = src.indexOf("actionGetChapterItemById");
      const afterFn = src.slice(itemFn, itemFn + 800);
      expect(afterFn).toContain("visibility");
      expect(afterFn).toContain("getCurrentUserId");
    });
  });

  describe("schema has no bare foreign keys", () => {
    it("ChapterItem.deckId has a relation with onDelete", () => {
      const src = readSrc("prisma/schema.prisma");
      const chapterItemBlock = src.match(/model ChapterItem \{[\s\S]*\n\}/);
      expect(chapterItemBlock).toBeTruthy();
      expect(chapterItemBlock![0]).toContain("deck");
      expect(chapterItemBlock![0]).toContain("onDelete: SetNull");
    });
  });

  describe("all API GET routes check ownership or visibility", () => {
    it("decks/[id]/cards GET checks deck visibility for non-owners", () => {
      const src = readSrc("src/app/api/v1/decks/[id]/cards/route.ts");
      expect(src).toContain("visibility");
      expect(src).toContain("PUBLIC");
    });

    it("items/[id] GET checks course visibility", () => {
      const src = readSrc("src/app/api/v1/items/[id]/route.ts");
      const getFn = src.indexOf("async function GET");
      const afterFn = src.slice(getFn, getFn + 1000);
      expect(afterFn).toContain("checkItemAccess");
      expect(afterFn).toContain("Forbidden");
    });
  });
});
