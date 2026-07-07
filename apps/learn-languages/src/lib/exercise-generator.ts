import type { DialogueLine, VocabularyItem, ExerciseQuestion } from "@/modules/course/course-repository-dto";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

function distractors(items: VocabularyItem[], correct: string, count: number): string[] {
  const pool = items.filter((v) => v.translation !== correct).map((v) => v.translation);
  return pickRandom(pool, count);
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
): ExerciseQuestion[] {
  const questions: ExerciseQuestion[] = [];

  if (vocab.length >= 4) {
    const sampled = pickRandom(vocab, Math.min(6, vocab.length));
    for (const v of sampled) {
      const opts = shuffle([v.translation, ...distractors(vocab, v.translation, 3)]);
      questions.push({
        type: "MULTIPLE_CHOICE",
        question: messages.whatDoesItMean(v.word),
        options: opts,
        answer: opts.indexOf(v.translation),
        explanation: `${v.word} = ${v.translation}`,
      });
    }

    const fillVocab = vocab.filter((v) => v.example);
    for (const v of pickRandom(fillVocab, Math.min(2, fillVocab.length))) {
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
    const sampled = pickRandom(dialogue, Math.min(3, dialogue.length));
    for (const line of sampled) {
      const words = line.text.split(/\s+/).filter((w) => w.length > 0);
      if (words.length < 3) continue;
      const shuffled = shuffle(words);
      questions.push({
        type: "MULTIPLE_CHOICE",
        question: `${messages.arrangeWords}\n${shuffled.join(" / ")}`,
        options: [line.text, shuffle(words).join(" "), shuffle(words).join(" "), shuffle(words).join(" ")],
        answer: 0,
        explanation: line.translation ?? "",
      });
    }

    const transLine = pickRandom(dialogue, 1)[0];
    if (transLine && transLine.translation) {
      questions.push({
        type: "FILL_BLANK",
        question: `${messages.translateToTarget}\n${transLine.translation}`,
        answer: transLine.text,
        explanation: transLine.text,
      });
    }
  }

  if (custom.length > 0) {
    questions.push(...shuffle(custom).slice(0, 3));
  }

  return shuffle(questions);
}
