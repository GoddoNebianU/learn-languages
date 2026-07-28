"use client";
import { useEffect } from "react";
import Link from "next/link";
import {
  BarChart3,
  Binary,
  Brain,
  Calculator,
  FileText,
  SlidersHorizontal,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import type { Subject } from "../data/types";
import type { FormulaView } from "../data/formula-registry";

const SUBJECT_ICONS: Record<string, LucideIcon> = {
  shudian: Binary,
  modian: Waves,
  dianci: Zap,
  zikong: SlidersHorizontal,
};

const TOOLS: Array<{ to: string; icon: LucideIcon; title: string; desc: string }> = [
  { to: "/memorize", icon: Brain, title: "公式背诵", desc: "闪卡训练 · 选择题模式" },
  { to: "/examples", icon: FileText, title: "电磁场例题", desc: "期末考点全覆盖" },
  { to: "/stats", icon: BarChart3, title: "复习统计", desc: "进度概览 · 最近复习记录" },
];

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
          数电 · 模电 · 电磁场与电磁波 · 自动控制原理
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
            复习工具
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((t) => {
              const Icon = t.icon;
              return (
                <Link key={t.to} href={t.to} className="block">
                  <Card variant="bordered" clickable padding="sm" className="h-full">
                    <div className="flex flex-row items-center gap-3">
                      <Icon size={20} className="shrink-0 text-accent" />
                      <div className="flex flex-col gap-0.5">
                        <Text weight="semibold">{t.title}</Text>
                        <Text size="sm" tone="muted">
                          {t.desc}
                        </Text>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
