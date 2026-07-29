"use client";
import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@goddonebianu/design-system/accordion";
import type { DerivationStep, SymbolDict } from "../data/types";
import { markupSymbols } from "../lib/markupSymbols";
import { renderInline } from "../lib/katex";

interface DerivationStepsProps {
  steps: DerivationStep[];
  symbols: SymbolDict;
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );
}

function renderTextWithMath(text: string, allTokens: string[], dict: SymbolDict): string {
  if (!text) return "";
  return text
    .split(/(\$[^$]+\$)/g)
    .map((part) => {
      if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
        const tex = part.slice(1, -1);
        try {
          return renderInline(markupSymbols(tex, allTokens, dict));
        } catch {
          return escapeHtml(part);
        }
      }
      return escapeHtml(part);
    })
    .join("");
}

export function DerivationSteps({ steps, symbols }: DerivationStepsProps) {
  const t = useTranslations("formula");
  const allTokens = Object.keys(symbols);

  const rendered = steps.map((s) => ({
    textHtml: renderTextWithMath(s.text, allTokens, symbols),
    mathHtml:
      s.latex != null && s.latex !== ""
        ? renderInline(markupSymbols(s.latex, allTokens, symbols))
        : "",
  }));

  return (
    <Accordion type="single" collapsible className="derivation">
      <AccordionItem value="step" className="border-0">
        <AccordionTrigger
          className="derivation__toggle justify-start hover:no-underline"
          onClick={(e) => e.stopPropagation()}
        >
          {t("derivation")}
          <span className="derivation__toggle-count">
            {t("stepsCount", { count: steps.length })}
          </span>
        </AccordionTrigger>
        <AccordionContent className="p-0">
          <ol className="derivation__list">
            {rendered.map((s, i) => (
              <li className="derivation__step" key={i}>
                <span
                  className="derivation__step-text"
                  dangerouslySetInnerHTML={{ __html: s.textHtml }}
                />
                {s.mathHtml && (
                  <span
                    className="derivation__step-math"
                    dangerouslySetInnerHTML={{ __html: s.mathHtml }}
                  />
                )}
              </li>
            ))}
          </ol>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
