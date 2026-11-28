/**
 * `/memorize` route body: resolves deck_id / course / chapter / lesson into a
 * study session, then renders the shared {@link Memorize} orchestrator.
 */
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { VStack } from "@goddonebianu/design-system/stack";

import { useSession } from "@/lib/queries";

import type { MemorizeSearchParams } from "../types";
import { loadMemorizeSource } from "../lib/memorize-source";
import { Memorize } from "./memorize";

interface MemorizePageProps {
  searchParams: MemorizeSearchParams;
}

export function MemorizePage({ searchParams }: MemorizePageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const currentUserId = session.user?.id ?? null;

  const { deck_id: deckIdParam, course, chapter, lesson } = searchParams;
  const query = useQuery({
    queryKey: ["memorize-source", deckIdParam ?? "", course ?? "", chapter ?? "", lesson ?? ""],
    queryFn: () => loadMemorizeSource(searchParams),
  });

  const source = query.data;

  useEffect(() => {
    if (!source || source.kind !== "redirect") return;
    if (source.courseId) {
      void navigate({ to: "/courses/$id", params: { id: source.courseId } });
    } else {
      void navigate({ to: "/decks" });
    }
  }, [source, navigate]);

  if (query.isPending || (source && source.kind === "redirect")) {
    return (
      <VStack align="center" gap={4} className="py-12">
        <Skeleton variant="circular" className="mb-4 h-12 w-12" />
        <p className="text-gray-600">{t("common.loading")}</p>
      </VStack>
    );
  }

  if (query.isError || !source) {
    return (
      <VStack align="center" className="py-12">
        <div className="mb-4 max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-600">
          {query.error instanceof Error ? query.error.message : t("common.loadFailed")}
        </div>
        <Button variant="secondary" onClick={() => void navigate({ to: "/decks" })}>
          {t("memorize.review.backToDecks")}
        </Button>
      </VStack>
    );
  }

  if (source.kind === "course") {
    return (
      <Memorize
        deckName={source.deckName}
        initialCards={source.cards}
        currentUserId={currentUserId}
      />
    );
  }

  return (
    <Memorize deckId={source.deckId} deckName={source.deckName} currentUserId={currentUserId} />
  );
}
