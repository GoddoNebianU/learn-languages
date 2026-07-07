/**
 * Deduplicate vocabulary across lessons in the Uyghur course.
 * For each word, keeps only its first occurrence (earliest chapter/item).
 * Removes duplicates from later lessons.
 *
 * Usage:
 *   DATABASE_URL=xxx npx tsx scripts/utils/dedup-uyghur-vocab.ts [--dry-run]
 */

import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const dryRun = process.argv.includes("--dry-run");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

interface VocabItem {
  word: string;
  pronunciation?: string;
  translation: string;
  partOfSpeech?: string;
  example?: string;
}

interface LessonContentData {
  article?: { body: string; translation?: string };
  dialogue?: { lines: { speaker: string; text: string; translation?: string }[] };
  vocabulary?: { items: VocabItem[] };
  grammar?: { body: string };
  exercises?: { questions: unknown[] };
}

async function main() {
  const USERNAME = "goddonebianu";

  const user = await prisma.user.findFirst({ where: { username: USERNAME } });
  if (!user) {
    console.log(`User "${USERNAME}" not found`);
    return;
  }

  const course = await prisma.course.findFirst({
    where: { userId: user.id, language: "Uyghur" },
    include: {
      chapters: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            where: { type: "LESSON" },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });

  if (!course) {
    console.log("Uyghur course not found");
    return;
  }

  console.log(`Course: "${course.title}" (id=${course.id})`);
  console.log(`Mode: ${dryRun ? "DRY RUN" : "LIVE"}\n`);

  const seenWords = new Map<string, { chapter: string; lesson: string }>();
  let totalDupes = 0;
  let itemsModified = 0;

  for (const ch of course.chapters) {
    for (const item of ch.items) {
      const content = item.content as LessonContentData | null;
      const vocab = content?.vocabulary?.items;
      if (!vocab || vocab.length === 0) continue;

      const uniqueVocab: VocabItem[] = [];
      const dupesInThisLesson: string[] = [];

      for (const v of vocab) {
        const key = v.word.trim();
        if (seenWords.has(key)) {
          const first = seenWords.get(key)!;
          dupesInThisLesson.push(`  ✗ "${key}" (first in ${first.chapter} > ${first.lesson})`);
          totalDupes++;
        } else {
          seenWords.set(key, {
            chapter: `Ch${ch.sortOrder + 1} "${ch.title}"`,
            lesson: `Item${item.sortOrder + 1} "${item.title}"`,
          });
          uniqueVocab.push(v);
        }
      }

      if (dupesInThisLesson.length > 0) {
        itemsModified++;
        console.log(`[Ch${ch.sortOrder + 1}] "${item.title}" — removed ${dupesInThisLesson.length} dupes (kept ${uniqueVocab.length}):`);
        console.log(dupesInThisLesson.join("\n"));

        if (!dryRun) {
          const newContent = { ...content, vocabulary: { items: uniqueVocab } };
          await prisma.chapterItem.update({
            where: { id: item.id },
            data: { content: newContent as object },
          });
        }
      } else if (vocab.length > 0) {
        console.log(`[Ch${ch.sortOrder + 1}] "${item.title}" — ${vocab.length} words, all unique`);
      }
    }
  }

  console.log(`\n---`);
  console.log(`Total unique words: ${seenWords.size}`);
  console.log(`Total duplicates removed: ${totalDupes}`);
  console.log(`Lessons modified: ${itemsModified}`);
  if (dryRun) console.log("\n(DRY RUN — no changes made. Remove --dry-run to apply.)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
