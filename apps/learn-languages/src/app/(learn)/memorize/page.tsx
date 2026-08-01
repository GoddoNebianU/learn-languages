import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { actionGetDeckById } from "@/modules/deck/deck-action";
import {
  getCourse,
  getChapters,
  getChapterItem,
  getChapterVocabulary,
} from "@/modules/course/course-data";
import type { VocabularyItem } from "@/modules/course/course-content-schemas";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import { Memorize } from "./Memorize";

type MemorizeSearchParams = {
  deck_id?: string;
  course?: string;
  chapter?: string;
  lesson?: string;
};

function mapVocabToCards(items: VocabularyItem[], queryLang: string): ActionOutputCard[] {
  const now = new Date();
  return items.map((item, index) => ({
    id: index + 1,
    deckId: 0,
    word: item.word,
    ipa: item.pronunciation ?? null,
    queryLang,
    cardType: "WORD" as const,
    meanings: [
      {
        partOfSpeech: item.partOfSpeech ?? null,
        definition: item.translation,
        examples: item.example
          ? [{ example: item.example, translation: item.exampleTranslation ?? null }]
          : [],
      },
    ],
    hidden: false,
    createdAt: now,
    updatedAt: now,
  }));
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<MemorizeSearchParams>;
}): Promise<Metadata> {
  const { deck_id, course, chapter, lesson } = await searchParams;

  if (course && lesson) {
    const courseInfo = getCourse(course);
    const item = courseInfo ? getChapterItem(course, lesson) : null;
    const title = courseInfo && item ? `${courseInfo.title} — ${item.title}` : "Study Mode";
    return { title: `${title} | Learn Languages`, description: "Study lesson vocabulary." };
  }

  if (course && chapter) {
    const courseInfo = getCourse(course);
    const chapterInfo = courseInfo ? getChapters(course).find((ch) => ch.id === chapter) : null;
    const title =
      courseInfo && chapterInfo ? `${courseInfo.title} — ${chapterInfo.title}` : "Study Mode";
    return { title: `${title} | Learn Languages`, description: "Study chapter vocabulary." };
  }

  const deckInfo = deck_id
    ? (await actionGetDeckById({ deckId: Number(deck_id) })).data
    : undefined;
  return {
    title: deckInfo ? `Study: ${deckInfo.name} | Learn Languages` : "Study Mode | Learn Languages",
    description: "Study and memorize flashcards in this deck.",
  };
}

export default async function MemorizePage({
  searchParams,
}: {
  searchParams: Promise<MemorizeSearchParams>;
}) {
  const userId = await getCurrentUserId();
  const { deck_id, course, chapter, lesson } = await searchParams;

  if (course && lesson) {
    const courseInfo = getCourse(course);
    if (!courseInfo) redirect("/courses");

    const item = getChapterItem(course, lesson);
    if (!item) redirect(`/courses/${course}`);

    const vocab = item.content.vocabulary?.items ?? [];
    if (vocab.length === 0) redirect(`/courses/${course}/lesson/${lesson}`);

    const cards = mapVocabToCards(vocab, courseInfo.language || "en");
    const deckName = `${courseInfo.title} — ${item.title}`;

    return <Memorize deckName={deckName} initialCards={cards} currentUserId={userId} />;
  }

  if (course && chapter) {
    const courseInfo = getCourse(course);
    if (!courseInfo) redirect("/courses");

    const chapterInfo = getChapters(course).find((ch) => ch.id === chapter);
    if (!chapterInfo) redirect(`/courses/${course}`);

    const vocab = getChapterVocabulary(course, chapter);
    if (vocab.length === 0) redirect(`/courses/${course}`);

    const cards = mapVocabToCards(vocab, courseInfo.language || "en");
    const deckName = `${courseInfo.title} — ${chapterInfo.title}`;

    return <Memorize deckName={deckName} initialCards={cards} currentUserId={userId} />;
  }

  if (!deck_id) redirect("/decks");

  const deckId = Number(deck_id);
  if (!deckId) redirect("/decks");

  const deckInfo = (await actionGetDeckById({ deckId })).data;
  if (!deckInfo) redirect("/decks");

  const isOwner = userId === deckInfo.userId;
  const isPublic = deckInfo.visibility === "PUBLIC";
  if (!isOwner && !isPublic) redirect("/decks");

  return <Memorize deckId={deckId} deckName={deckInfo.name} currentUserId={userId} />;
}
