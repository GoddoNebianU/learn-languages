export type ProbeCategory = "fact" | "review";

export interface FactProbe {
  id: string;
  category: "fact";
  prompt: string;
  good: string[];
  bad: string[];
}

export interface ReviewProbe {
  id: string;
  category: "review";
  prompt: string;
  planted_corrections: string[];
}

export type Probe = FactProbe | ReviewProbe;

export interface ProbeSet {
  language: string;
  notes?: string;
  probes: Probe[];
}

export interface ModelCandidate {
  id: string;
  label: string;
  provider: "openrouter" | "deepseek-direct";
  baseline?: boolean;
}

export interface ProbeResponse {
  probeId: string;
  ok: boolean;
  content: string;
  error?: string;
  latencyMs: number;
}

export interface ProbeScore {
  probeId: string;
  score: number;
  detail: string;
}

export interface ModelResult {
  model: ModelCandidate;
  responses: ProbeResponse[];
  scores: ProbeScore[];
  total: number;
}
