/**
 * Seed vocabulary decks for the Uyghur course from JSON files in
 * src/data/courses/uyghur/. Creates one PUBLIC deck per lesson,
 * linked via Deck.sourceCourseId + Deck.sourceChapterItemId.
 *
 * Idempotent: deletes existing decks with sourceCourseId="uyghur" first.
 *
 * Usage:
 *   DATABASE_URL=xxx npx tsx scripts/seed/seed-uyghur-course-v2.ts
 */

import "dotenv/config";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const SYSTEM_USERNAME = "learn-languages";
const COURSE_SLUG = "uyghur";
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses", COURSE_SLUG);

type VocabItem = {
  word: string;
  pronunciation?: string;
  translation: string;
  partOfSpeech?: string;
  example?: string;
  exampleTranslation?: string;
};

type LessonFile = {
  title: string;
  vocabulary?: { items: VocabItem[] };
};

type CourseMeta = {
  id: string;
  course: { title: string; description: string; language: string; learnerLanguage: string };
  chapters: { id: string; title: string; lessons: { id: string; file: string }[] }[];
};

function loadCourse(): CourseMeta {
  return JSON.parse(readFileSync(join(DATA_DIR, "meta.json"), "utf8"));
}

async function createDeckForLesson(
  userId: string,
  courseTitle: string,
  courseLanguage: string,
  lessonSlug: string,
  lesson: LessonFile,
  sortOrder: number,
): Promise<number> {
  const deck = await prisma.deck.create({
    data: {
      name: `${courseTitle} — ${lesson.title}`,
      desc: `${courseLanguage} vocabulary — ${lesson.title}`,
      userId,
      visibility: "PUBLIC",
      source: "course",
      sourceCourseId: COURSE_SLUG,
      sourceChapterItemId: lessonSlug,
      sortOrder,
    },
  });

  const items = (lesson.vocabulary?.items ?? []).filter((v) => v.word && v.translation);
  if (items.length === 0) return deck.id;

  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    await prisma.card.create({
      data: {
        deckId: deck.id,
        word: v.word,
        ipa: v.pronunciation ?? null,
        queryLang: courseLanguage.toLowerCase(),
        cardType: "WORD",
        sortOrder: i,
        meanings: {
          create: [{
            partOfSpeech: v.partOfSpeech ?? null,
            definition: v.translation,
            examples: v.example
              ? { create: [{ example: v.example, translation: v.exampleTranslation ?? null }] }
              : undefined,
          }],
        },
      },
    });
  }

  return deck.id;
}

async function main() {
  const meta = loadCourse();
  const allLessons: { slug: string; file: string }[] = [];
  for (const ch of meta.chapters) {
    for (const l of ch.lessons) {
      allLessons.push({ slug: l.id, file: l.file });
    }
  }

  console.log(`Seeding vocabulary decks for course "${meta.course.title}" (${COURSE_SLUG})`);
  console.log(`Lessons: ${allLessons.length}`);

  let user = await prisma.user.findFirst({ where: { username: SYSTEM_USERNAME } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        id: "system-learn-languages",
        username: SYSTEM_USERNAME,
        name: "官方课程",
        email: "system@learn-languages.local",
      },
    });
    console.log(`Created system user: ${user.id}`);
  } else {
    console.log(`Found system user: ${user.id}`);
  }

  const existing = await prisma.deck.findMany({
    where: { sourceCourseId: COURSE_SLUG },
    select: { id: true },
  });
  if (existing.length > 0) {
    console.log(`Deleting ${existing.length} existing course decks...`);
    await prisma.deck.deleteMany({ where: { id: { in: existing.map((d) => d.id) } } });
  }

  console.log("Creating decks...");
  for (let i = 0; i < allLessons.length; i++) {
    const { slug, file } = allLessons[i];
    const lesson = JSON.parse(readFileSync(join(DATA_DIR, file), "utf8")) as LessonFile;
    const deckId = await createDeckForLesson(
      user.id,
      meta.course.title,
      meta.course.language,
      slug,
      lesson,
      i,
    );
    console.log(`  ${slug}: deck=${deckId} (${lesson.title})`);
  }

  console.log(`\nCreated ${allLessons.length} vocabulary decks. Seed complete!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
