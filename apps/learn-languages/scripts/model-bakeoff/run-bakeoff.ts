import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listCandidates } from "./client";
import { runModel } from "./runner";
import type { ModelCandidate, ProbeSet } from "./types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = join(__dirname, "results");

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (k: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const probes = get("probes") ?? "uyghur";
  const concurrency = parseInt(get("concurrency") ?? "5", 10);
  const onlyArg = get("only");
  const only = onlyArg ? onlyArg.split(",") : null;
  const free = args.includes("--free");
  return { probes, concurrency, only, free };
}

async function main() {
  const { probes, concurrency, only, free } = parseArgs();
  const probePath = join(__dirname, "probes", `${probes}.json`);
  const probeSet = JSON.parse(readFileSync(probePath, "utf8")) as ProbeSet;
  console.log(
    `Bake-off: ${probeSet.language} (${probeSet.probes.length} probes)${free ? " [free tier]" : " [paid flagships]"}`
  );

  let candidates = await listCandidates({ free });
  if (only)
    candidates = candidates.filter((c) =>
      only.some((o) => c.id.includes(o) || c.label.toLowerCase().includes(o.toLowerCase()))
    );
  console.log(`Candidates (${candidates.length}):`);
  for (const c of candidates) console.log(`  ${c.baseline ? "[baseline] " : ""}${c.label}`);
  if (candidates.length === 0) {
    console.error("No candidates.");
    process.exit(1);
  }

  const results = await runBatch(candidates, probeSet, concurrency);

  results.sort((a, b) => b.total - a.total);
  console.log("\n=== RESULTS (sorted by score) ===");
  console.log("score  model");
  for (const r of results) {
    const tag = r.model.baseline ? " (baseline)" : "";
    console.log(`${(r.total * 100).toFixed(0).padStart(3)}%   ${r.model.label}${tag}`);
  }

  console.log("\n=== per-probe detail (top 4) ===");
  for (const r of results.slice(0, 4)) {
    console.log(`\n${r.model.label}:`);
    for (const s of r.scores)
      console.log(`  ${s.score.toFixed(2)}  ${s.probeId.padEnd(18)} ${s.detail}`);
  }

  mkdirSync(RESULTS_DIR, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const outPath = join(RESULTS_DIR, `bakeoff-${probes}-${ts}.json`);
  writeFileSync(
    outPath,
    JSON.stringify({ language: probeSet.language, timestamp: ts, results }, null, 2)
  );
  console.log(`\nSaved: ${outPath}`);
}

async function runBatch(candidates: ModelCandidate[], probeSet: ProbeSet, concurrency: number) {
  const out = [];
  for (let i = 0; i < candidates.length; i += concurrency) {
    const batch = candidates.slice(i, i + concurrency);
    const done = await Promise.all(
      batch.map((c) =>
        runModel(c, probeSet.probes).catch((e) => {
          console.error(`  ${c.label} FAILED: ${e instanceof Error ? e.message : e}`);
          return null;
        })
      )
    );
    for (const r of done) {
      if (r) {
        out.push(r);
        const tag = r.model.baseline ? " (baseline)" : "";
        console.log(`  done: ${r.model.label}${tag} → ${(r.total * 100).toFixed(0)}%`);
      }
    }
  }
  return out;
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
