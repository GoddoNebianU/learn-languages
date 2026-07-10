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

async function main() {
  const meta = JSON.parse(
    readFileSync(join(__dirname, "..", "..", "src", "data", "courses", "uyghur", "meta.json"), "utf8")
  ) as {
    id: string;
    course: { title: string };
    chapters: { id: string; lessons: { id: string; file: string }[] }[];
  };

  const titleToSlug = new Map<string, string>();
  for (const ch of meta.chapters) {
    for (const lesson of ch.lessons) {
      const file = JSON.parse(
        readFileSync(join(__dirname, "..", "..", "src", "data", "courses", "uyghur", lesson.file), "utf8")
      ) as { title: string };
      titleToSlug.set(file.title, lesson.id);
    }
  }

  const prefix = `${meta.course.title} — `;
  const decks = await prisma.deck.findMany({
    where: { source: "course", sourceCourseId: null },
    select: { id: true, name: true },
  });

  console.log(`Found ${decks.length} unlinked course decks`);
  let updated = 0;
  for (const deck of decks) {
    const lessonTitle = deck.name.startsWith(prefix)
      ? deck.name.slice(prefix.length)
      : deck.name;
    const slug = titleToSlug.get(lessonTitle);
    if (!slug) {
      console.warn(`  SKIP: no match for "${lessonTitle}"`);
      continue;
    }
    await prisma.deck.update({
      where: { id: deck.id },
      data: { sourceCourseId: meta.id, sourceChapterItemId: slug },
    });
    updated++;
  }
  console.log(`Linked ${updated}/${decks.length} decks`);

  const orphanCourseIds = await prisma.courseEnrollment.findMany({
    where: { courseId: { not: meta.id } },
    select: { courseId: true },
    distinct: ["courseId"],
  });
  for (const { courseId } of orphanCourseIds) {
    await prisma.courseEnrollment.updateMany({
      where: { courseId },
      data: { courseId: meta.id },
    });
  }
  console.log(`Fixed ${orphanCourseIds.length} orphan enrollment course IDs`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
