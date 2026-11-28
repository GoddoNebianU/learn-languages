import { GraduationCap } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { VStack } from "@goddonebianu/design-system/stack";

import { SpeakButtons } from "@/components/ui/speak-buttons";
import { formatIpaDisplay } from "@/lib/ipa";
import type { TextDir, TtsControls, VocabularyItem } from "@/features/lesson/types";

interface VocabularySectionProps {
  items: VocabularyItem[];
  courseId: string;
  lessonId: string;
  dir: TextDir;
  tts: TtsControls;
}

export function VocabularySection({ items, courseId, lessonId, dir, tts }: VocabularySectionProps) {
  const { t } = useTranslation();

  return (
    <VStack gap={4} align="stretch">
      <div className="flex justify-end">
        <a
          href={`/memorize?course=${courseId}&lesson=${lessonId}`}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
        >
          <GraduationCap size={16} />
          {t("courses.lesson.study")}
        </a>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr className="border-b-2 border-gray-200">
              <th className="px-3 py-2 text-left font-semibold text-gray-700">
                {t("courses.lesson.word")}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-700">
                {t("courses.lesson.pronunciation")}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-700">
                {t("courses.lesson.translation")}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-700">
                {t("courses.lesson.example")}
              </th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={index} className="border-b border-gray-100">
                <td className="px-3 py-2 font-medium text-gray-900" dir={dir}>
                  {item.word}
                </td>
                <td className="px-3 py-2 text-gray-500">
                  {formatIpaDisplay(item.pronunciation) || "—"}
                </td>
                <td className="px-3 py-2 text-gray-700">{item.translation}</td>
                <td className="px-3 py-2 text-gray-500" dir={dir}>
                  {item.example || "—"}
                  {item.exampleTranslation && (
                    <div className="text-xs text-gray-400 italic">{item.exampleTranslation}</div>
                  )}
                </td>
                <td className="px-3 py-2">
                  <SpeakButtons
                    text={item.word}
                    playOrReplay={tts.playOrReplay}
                    regenerate={tts.speak}
                    isLoading={tts.isLoading}
                    isLoggedIn={tts.isLoggedIn}
                    onError={tts.onTtsError}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VStack>
  );
}
