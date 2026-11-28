/**
 * Resolve a `/memorize?...` URL to either a deck-backed or course-backed study
 * session.
 */
import type { Card } from "@/features/cards/types";
import type { Deck } from "@/features/decks/types";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { deckSchema } from "@/features/decks/types";

import {
  loadChapter,
  loadChapterVocabulary,
  loadCourse,
  loadLessonVocabulary,
} from "./course-data";
import type { VocabularyItem } from "./course-data";
import type { MemorizeSearchParams } from "../types";

export type MemorizeSource =
  | { kind: "deck"; deckId: number; deckName: string }
  | { kind: "course"; deckName: string; cards: Card[] }
  | { kind: "redirect"; courseId?: string };

function mapVocabularyToCards(items: VocabularyItem[], queryLang: string): Card[] {
  const now = new Date().toISOString();
  return items.map((item, index) => ({
    id: index + 1,
    deckId: 0,
    word: item.word,
    ipa: item.pronunciation ?? null,
    queryLang,
    cardType: "WORD",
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

async function loadDeck(deckId: number): Promise<Deck | null> {
  const result = await callAction<unknown>("getDeckById", { deckId });
  return parseActionData(deckSchema, result);
}

function asId(value: string | number | undefined): string | undefined {
  if (typeof value === "string") return value.length > 0 ? value : undefined;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

export async function loadMemorizeSource(search: MemorizeSearchParams): Promise<MemorizeSource> {
  const course = asId(search.course);
  const chapter = asId(search.chapter);
  const lesson = asId(search.lesson);
  const deckIdParam = asId(search.deck_id);

  if (course && lesson) {
    const courseInfo = await loadCourse(course);
    if (!courseInfo) return { kind: "redirect", courseId: course };

    const lessonInfo = await loadLessonVocabulary(course, lesson);
    if (!lessonInfo) return { kind: "redirect", courseId: course };
    if (lessonInfo.items.length === 0) return { kind: "redirect", courseId: course };

    return {
      kind: "course",
      deckName: `${courseInfo.title} — ${lessonInfo.title}`,
      cards: mapVocabularyToCards(lessonInfo.items, courseInfo.language || "en"),
    };
  }

  if (course && chapter) {
    const courseInfo = await loadCourse(course);
    if (!courseInfo) return { kind: "redirect", courseId: course };

    const chapterInfo = await loadChapter(course, chapter);
    if (!chapterInfo) return { kind: "redirect", courseId: course };

    const items = await loadChapterVocabulary(course, chapter);
    if (!items || items.length === 0) return { kind: "redirect", courseId: course };

    return {
      kind: "course",
      deckName: `${courseInfo.title} — ${chapterInfo.title}`,
      cards: mapVocabularyToCards(items, courseInfo.language || "en"),
    };
  }

  if (course) return { kind: "redirect", courseId: course };

  if (!deckIdParam) return { kind: "redirect" };
  const deckId = Number(deckIdParam);
  if (!Number.isInteger(deckId) || deckId <= 0) return { kind: "redirect" };

  const deck = await loadDeck(deckId);
  if (!deck) return { kind: "redirect" };

  return { kind: "deck", deckId, deckName: deck.name };
}
