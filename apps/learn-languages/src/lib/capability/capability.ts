import { prisma } from "../db";
import { createLogger } from "../logger";
import {
  CAPABILITY_KEYS,
  DEFAULT_CAPABILITIES,
  type Services,
  servicesSchema,
} from "../services-schema";
import { CAPABILITY } from "@/config/app";

const log = createLogger("capability");

const CACHE_TTL_MS = CAPABILITY.CACHE_TTL_MS;

interface CachedState {
  capabilities: Map<string, boolean>;
  services: Services;
  cachedAt: number;
}

let _cache: CachedState | null = null;
let _loadPromise: Promise<CachedState> | null = null;

function isCacheValid(): boolean {
  return _cache !== null && Date.now() - _cache.cachedAt < CACHE_TTL_MS;
}

async function doLoad(): Promise<CachedState> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });

  // Validate services JSON from DB; fall back to defaults on parse failure
  const parseResult = servicesSchema.safeParse(config?.services ?? {});
  let services: Services;
  if (parseResult.success) {
    services = parseResult.data;
  } else {
    log.warn("system_config.services validation failed — using defaults", {
      issues: parseResult.error.issues,
    });
    services = servicesSchema.parse({}); // safe: all sub-schemas have defaults
  }

  const capabilities = new Map<string, boolean>();
  for (const key of CAPABILITY_KEYS) {
    capabilities.set(key, config ? (config[key] as boolean) : DEFAULT_CAPABILITIES[key]);
  }

  return { capabilities, services, cachedAt: Date.now() };
}

async function loadCapabilities(): Promise<CachedState> {
  if (isCacheValid() && _cache) return _cache;
  // Single-flight: concurrent callers share the same in-flight load
  if (_loadPromise) return _loadPromise;
  _loadPromise = doLoad();
  try {
    _cache = await _loadPromise;
    return _cache;
  } finally {
    _loadPromise = null;
  }
}

export function invalidateCapabilityCache(): void {
  _cache = null;
}

// ─── Public API ─────────────────────────────────────────

export async function getCapabilities(): Promise<Record<string, boolean>> {
  const { capabilities } = await loadCapabilities();
  const result: Record<string, boolean> = {};
  for (const [key, value] of capabilities) {
    result[key] = value;
  }
  return result;
}

export async function hasCapability(name: string): Promise<boolean> {
  const { capabilities } = await loadCapabilities();
  return capabilities.get(name) ?? false;
}

export async function getServices(): Promise<Services> {
  const { services } = await loadCapabilities();
  return services;
}

// ─── Service config accessors (typed, no more `as` casting) ──

export function getLlmConfig(services: Services) {
  return services.llm;
}

export function getTtsConfig(services: Services) {
  return services.tts;
}

export function getSmtpConfig(services: Services) {
  return services.smtp;
}

export function getRateLimitConfig(services: Services) {
  return services.rateLimit;
}
