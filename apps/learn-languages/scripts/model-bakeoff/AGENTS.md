# Model Bake-off

Scope: `scripts/model-bakeoff/**`（模型选型基准工具）。冲突时本文件优先于 app L1。

Reusable tool to pick the best LLM for a target language, by probing candidate
models on a small set of discriminative cases (derived from known systematic
errors) and ranking them. Used once, at model-selection time — a benchmark, not
a runtime crutch.

## When to use

Before generating a new course (or when the current model is weak at a
language). Finds which model has the best factual knowledge + self-review
ability for that language.

## Run

```bash
# keys: OpenRouter (free models) + optional DeepSeek direct (baseline)
OPENROUTER_API_KEY=REDACTED
  npx tsx scripts/model-bakeoff/run-bakeoff.ts --probes uyghur [--concurrency 5] [--only qwen,gpt-oss]
```

Outputs a ranked table to stdout and a full JSON to `results/bakeoff-<lang>-<ts>.json`.

## How it scores

- **fact** probes: known-good answer present AND known-bad (hallucination) absent
  = 1.0; both = 0.5; bad only = 0.
- **review** probe: fraction of planted-error corrections the model supplies.
- Total = mean across probes.

## Add a language

Write `probes/<lang>.json` (see `uyghur.json`): a list of probes where each has
a `prompt`, the `good` answer(s), and the `bad` hallucination(s) you want to
detect. The probes are the only language-specific part — the runner and scorer
are generic.

## Notes

- Free-model availability on OpenRouter changes over time; `listFreeCandidates`
  fetches the current free list and filters to famous recent releases (~18mo).
- Free models have rate limits; concurrency defaults to 5 with retry.
