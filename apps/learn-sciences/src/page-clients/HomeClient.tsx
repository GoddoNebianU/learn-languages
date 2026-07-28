"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Calculator, FileText, SlidersHorizontal, Zap, type LucideIcon } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import type { Subject } from "../data/types";
import type { FormulaView } from "../data/formula-registry";

const SUBJECT_ICONS: Record<string, LucideIcon> = {
  dianci: Zap,
  zikong: SlidersHorizontal,
};

interface HomeClientProps {
  syllabus: Subject[];
  formulaViews: FormulaView[];
}

export function HomeClient({ syllabus, formulaViews }: HomeClientProps) {
  useEffect(() => {
    document.title = "Learn Sciences · 工科考纲手册";
    document.documentElement.removeAttribute("data-subject");
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col gap-2">
        <Heading level="h1">Learn Sciences</Heading>
        <Text tone="muted" size="lg">
          考试大纲 · 公式手册 · 离线备考
        </Text>
      </div>

      <div className="flex flex-col gap-10">
        <section>
          <Heading level="h3" className="mb-4">
            章节大纲
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {syllabus.map((s) => {
              const Icon = SUBJECT_ICONS[s.id] ?? FileText;
              return (
                <Link key={s.id} href={`/${s.id}/01`} className="block">
                  <Card
                    variant="bordered"
                    clickable
                    padding="sm"
                    data-subject={s.id}
                    className="h-full"
                  >
                    <div className="flex flex-row items-center gap-3">
                      <Icon size={20} className="shrink-0 text-accent" />
                      <div className="flex flex-col gap-0.5">
                        <Text weight="semibold">{s.name}</Text>
                        <Text size="sm" tone="muted">
                          {s.chapters.length} 章
                        </Text>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <Heading level="h3" className="mb-4">
            公式手册
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {formulaViews.map((v) => (
              <Link key={v.id} href={`/${v.routeName}`} className="block">
                <Card variant="bordered" clickable padding="sm" className="h-full">
                  <div className="flex flex-row items-center gap-3">
                    <Calculator size={20} className="shrink-0 text-accent" />
                    <div className="flex flex-col gap-0.5">
                      <Text weight="semibold">{v.title}</Text>
                      <Text size="sm" tone="muted">
                        {v.subtitle}
                      </Text>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <Heading level="h3" className="mb-4">
            例题
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Link href="/examples" className="block">
              <Card variant="bordered" clickable padding="sm" className="h-full">
                <div className="flex flex-row items-center gap-3">
                  <FileText size={20} className="shrink-0 text-accent" />
                  <div className="flex flex-col gap-0.5">
                    <Text weight="semibold">电磁场例题</Text>
                    <Text size="sm" tone="muted">
                      期末考点全覆盖
                    </Text>
                  </div>
                </div>
              </Card>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
