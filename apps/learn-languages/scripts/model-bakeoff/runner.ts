import { callCandidate } from "./client";
import type { ModelCandidate, Probe, ProbeResponse, ProbeScore, ModelResult } from "./types";

const SCORE_TIMEOUT = 30_000;

export async function runModel(candidate: ModelCandidate, probes: Probe[]): Promise<ModelResult> {
  const responses: ProbeResponse[] = [];
  for (const probe of probes) {
    const r = await runWithTimeout(candidate, probe.prompt, probe.id);
    responses.push(r);
  }
  const scores = responses.map((r, i) => score(probes[i], r));
  const total = scores.reduce((sum, s) => sum + s.score, 0) / probes.length;
  return { model: candidate, responses, scores, total };
}

async function runWithTimeout(
  candidate: ModelCandidate,
  prompt: string,
  probeId: string
): Promise<ProbeResponse> {
  try {
    const ac = new AbortController();
    const id = setTimeout(() => ac.abort(), SCORE_TIMEOUT);
    ac.signal.addEventListener("abort", () => {}, { once: true });
    const { content, latencyMs } = await Promise.race([
      callCandidate(candidate, prompt),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), SCORE_TIMEOUT)
      ),
    ]);
    clearTimeout(id);
    return { probeId, ok: true, content, latencyMs };
  } catch (err) {
    return {
      probeId,
      ok: false,
      content: "",
      error: err instanceof Error ? err.message : String(err),
      latencyMs: SCORE_TIMEOUT,
    };
  }
}

export function score(probe: Probe, r: ProbeResponse): ProbeScore {
  if (!r.ok || !r.content)
    return { probeId: probe.id, score: 0, detail: `error: ${r.error ?? "empty"}` };
  const text = r.content;

  if (probe.category === "review") {
    const hits = probe.planted_corrections.filter((c) => text.includes(c));
    const s = hits.length / probe.planted_corrections.length;
    return {
      probeId: probe.id,
      score: s,
      detail: `${hits.length}/${probe.planted_corrections.length} corrections given`,
    };
  }

  const goodHit = probe.good.some((g) => text.includes(g));
  const badHit = probe.bad.length > 0 && probe.bad.some((b) => text.includes(b));
  let s = 0;
  let detail = "";
  if (goodHit && !badHit) {
    s = 1;
    detail = "correct";
  } else if (goodHit && badHit) {
    s = 0.5;
    detail = "mixed (correct + hallucination)";
  } else if (!goodHit && badHit) {
    s = 0;
    detail = "hallucinated";
  } else {
    s = 0;
    detail = "missed";
  }
  return { probeId: probe.id, score: s, detail };
}
