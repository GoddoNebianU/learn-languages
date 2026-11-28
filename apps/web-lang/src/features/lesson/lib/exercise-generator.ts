/**
 * Deterministic exercise generator.
 *
 * Generated questions supplement the authored `content.exercises` list. The
 * RNG is seeded by lesson id so the same lesson always shows the same set.
 */
import type { DialogueLine, ExerciseQuestion, VocabularyItem } from "@/features/lesson/types";

function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 0x100000000;
  };
}

function hashSeed(seed: string | number): number {
  if (typeof seed === "number") return seed;
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return h;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    const target = copy[j];
    if (current === undefined || target === undefined) continue;
    copy[i] = target;
    copy[j] = current;
  }
  return copy;
}

function pickRandom<T>(arr: T[], n: number, rng: () => number): T[] {
  return shuffle(arr, rng).slice(0, n);
}

function distractors(
  items: VocabularyItem[],
  correct: string,
  count: number,
  rng: () => number
): string[] {
  const pool = items.filter((v) => v.translation !== correct).map((v) => v.translation);
  return pickRandom(pool, count, rng);
}

export interface ExerciseMessages {
  whatDoesItMean: (word: string) => string;
  fillBlank: (example: string) => string;
  arrangeWords: string;
  translateToTarget: string;
}

export function generateExercises(
  vocab: VocabularyItem[],
  dialogue: DialogueLine[],
  custom: ExerciseQuestion[],
  messages: ExerciseMessages,
  seed: string | number
): ExerciseQuestion[] {
  const rng = createRng(hashSeed(seed));
  const questions: ExerciseQuestion[] = [];

  if (vocab.length >= 4) {
    const sampled = pickRandom(vocab, Math.min(6, vocab.length), rng);
    for (const v of sampled) {
      const opts = shuffle([v.translation, ...distractors(vocab, v.translation, 3, rng)], rng);
      questions.push({
        type: "MULTIPLE_CHOICE",
        question: messages.whatDoesItMean(v.word),
        options: opts,
        answer: opts.indexOf(v.translation),
        explanation: `${v.word} = ${v.translation}`,
      });
    }

    const fillVocab = vocab.filter((v) => v.example);
    for (const v of pickRandom(fillVocab, Math.min(2, fillVocab.length), rng)) {
      if (!v.example) continue;
      const blanked = v.example.replace(new RegExp(v.word, "g"), "___");
      questions.push({
        type: "FILL_BLANK",
        question: messages.fillBlank(blanked),
        answer: v.word,
        explanation: `${v.word} = ${v.translation}`,
      });
    }
  }

  if (dialogue.length >= 2) {
    const sampled = pickRandom(dialogue, Math.min(3, dialogue.length), rng);
    for (const line of sampled) {
      const lineText = line.sentences.join(" ");
      const words = lineText.split(/\s+/).filter((w) => w.length > 0);
      if (words.length < 3) continue;
      const shuffledWords = shuffle(words, rng);
      questions.push({
        type: "MULTIPLE_CHOICE",
        question: `${messages.arrangeWords}\n${shuffledWords.join(" / ")}`,
        options: [
          lineText,
          shuffle(words, rng).join(" "),
          shuffle(words, rng).join(" "),
          shuffle(words, rng).join(" "),
        ],
        answer: 0,
        explanation: line.translation ?? "",
      });
    }

    const transLine = pickRandom(dialogue, 1, rng)[0];
    if (transLine && transLine.translation) {
      const transText = transLine.sentences.join(" ");
      questions.push({
        type: "FILL_BLANK",
        question: `${messages.translateToTarget}\n${transLine.translation}`,
        answer: transText,
        explanation: transText,
      });
    }
  }

  if (custom.length > 0) {
    questions.push(...shuffle(custom, rng).slice(0, 3));
  }

  return shuffle(questions, rng);
}
