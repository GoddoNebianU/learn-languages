"use client";
/* ==========================================================================
 * HomeClient.tsx — 主页（功能入口枢纽）的 client 部分
 *
 * 所有页面入口以卡片形式展示在主页，Header 只保留 logo（回主页）+
 * 主题切换。取代原来把 7 个入口塞在顶栏的拥挤设计。
 *
 * react-router-dom → next：Link → next/link（to → href）。
 * ========================================================================== */
import { useEffect } from "react";
import Link from "next/link";
import type { Subject } from "../data/types";
import type { FormulaView } from "../data/formula-registry";

const SUBJECT_ICONS: Record<string, string> = {
  shudian: "🔢",
  modian: "📡",
  dianci: "⚡",
};

const TOOLS = [
  { to: "/memorize", icon: "🧠", title: "公式背诵", desc: "闪卡训练 · 选择题模式" },
  { to: "/examples", icon: "📝", title: "电磁场例题", desc: "40 题 · 期末考点全覆盖" },
  { to: "/stats", icon: "📊", title: "复习统计", desc: "进度概览 · 最近复习记录" },
];

interface HomeClientProps {
  syllabus: Subject[];
  formulaViews: FormulaView[];
}

export function HomeClient({ syllabus, formulaViews }: HomeClientProps) {
  useEffect(() => {
    document.title = "电子技术基础 · 考纲手册";
    document.documentElement.removeAttribute("data-subject");
  }, []);

  return (
    <div className="home">
      <div className="home__hero">
        <h1 className="home__title">电子技术基础</h1>
        <p className="home__subtitle">数电 · 模电 · 电磁场与电磁波</p>
      </div>

      <section className="home__section">
        <h2 className="home__section-title">章节大纲</h2>
        <div className="home__grid">
          {syllabus.map((s) => (
            <Link key={s.id} href={`/${s.id}/01`} className="home-card" data-subject={s.id}>
              <span className="home-card__icon">{SUBJECT_ICONS[s.id] ?? "📖"}</span>
              <div className="home-card__body">
                <span className="home-card__title">{s.name}</span>
                <span className="home-card__desc">{s.chapters.length} 章</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="home__section">
        <h2 className="home__section-title">公式手册</h2>
        <div className="home__grid">
          {formulaViews.map((v) => (
            <Link key={v.id} href={`/${v.routeName}`} className="home-card">
              <span className="home-card__icon">📐</span>
              <div className="home-card__body">
                <span className="home-card__title">{v.title}</span>
                <span className="home-card__desc">{v.subtitle}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="home__section">
        <h2 className="home__section-title">复习工具</h2>
        <div className="home__grid">
          {TOOLS.map((t) => (
            <Link key={t.to} href={t.to} className="home-card">
              <span className="home-card__icon">{t.icon}</span>
              <div className="home-card__body">
                <span className="home-card__title">{t.title}</span>
                <span className="home-card__desc">{t.desc}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
