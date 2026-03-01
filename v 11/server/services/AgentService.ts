/**
 * AgentService.ts
 * Canonical service layer for agent operations.
 *
 * Features:
 *  - In-memory LRU-like TTL cache to avoid redundant DB fetches per message
 *  - getConfig: single entry-point for agent config (used by message routing, chat handlers)
 *  - createVersion: snapshot agent config into agent_versions on every save
 *  - publishVersion: set a version as the live published snapshot
 *  - stripCredentials: ensure no API keys leak into stored config
 *
 * Cache design:
 *  - Per-agent TTL of 60 seconds (configurable via AGENT_CACHE_TTL_MS env var)
 *  - Max 500 entries; when limit is reached the oldest entry is evicted
 *  - Cache is invalidated on every save/publish operation
 */

import { getSupabase } from '../lib/supabase.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AgentConfig {
  assistantName?: string;
  systemPrompt?: string;
  welcomeMessage?: string;
  voice?: string;
  language?: string;
  llmModel?: string;
  knowledgeSources?: any[];
  faqs?: any[];
  active_integrations?: Record<string, boolean>;
  [key: string]: any;
}

export interface AgentRecord {
  id: string;
  workspace_id: string;
  config: AgentConfig;
  published_version_id?: string;
  created_at?: string;
  updated_at?: string;
}

interface CacheEntry {
  agent: AgentRecord;
  expiresAt: number;
}

// ---------------------------------------------------------------------------
// Credential fields that must never be stored in agents.config
// ---------------------------------------------------------------------------
const CREDENTIAL_KEYS = new Set([
  'apiKey', 'api_key', 'secret', 'password', 'token',
  'accessToken', 'access_token', 'privateKey', 'private_key',
]);

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------
const CACHE_TTL_MS = parseInt(process.env.AGENT_CACHE_TTL_MS || '60000', 10);
const CACHE_MAX_SIZE = 500;

const agentCache = new Map<string, CacheEntry>();

function cacheSet(agentId: string, agent: AgentRecord): void {
  if (agentCache.size >= CACHE_MAX_SIZE) {
    // Evict the oldest entry
    const firstKey = agentCache.keys().next().value;
    if (firstKey) agentCache.delete(firstKey);
  }
  agentCache.set(agentId, { agent, expiresAt: Date.now() + CACHE_TTL_MS });
}

function cacheGet(agentId: string): AgentRecord | null {
  const entry = agentCache.get(agentId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    agentCache.delete(agentId);
    return null;
  }
  return entry.agent;
}

// ---------------------------------------------------------------------------
// AgentService
// ---------------------------------------------------------------------------
export class AgentService {

  /**
   * Get agent record, using in-memory cache to avoid repeated DB hits.
   * Falls back to Supabase on cache miss.
   */
  static async getConfig(agentId: string): Promise<AgentRecord | null> {
    const cached = cacheGet(agentId);
    if (cached) return cached;

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('agents')
      .select('id, workspace_id, config, published_version_id, created_at, updated_at')
      .eq('id', agentId)
      .single();

    if (error || !data) return null;

    const agent: AgentRecord = {
      id: data.id,
      workspace_id: data.workspace_id,
      config: data.config || {},
      published_version_id: data.published_version_id,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };

    cacheSet(agentId, agent);
    return agent;
  }

  /**
   * Invalidate the cache entry for an agent.
   * Call after any write that changes agent config.
   */
  static invalidate(agentId: string): void {
    agentCache.delete(agentId);
  }

  /**
   * Remove credential fields from a config object before storage.
   * Returns a clean copy — does NOT mutate the input.
   */
  static stripCredentials(config: AgentConfig): AgentConfig {
    const cleaned: AgentConfig = {};
    for (const [key, value] of Object.entries(config)) {
      if (CREDENTIAL_KEYS.has(key)) continue;
      // Recursively strip from nested objects (but not arrays of knowledge sources etc.)
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        cleaned[key] = AgentService.stripCredentials(value as AgentConfig);
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }

  /**
   * Save an agent config snapshot as a new version row in agent_versions.
   * Automatically strips credentials before snapshotting.
   * Returns the new version ID and version number.
   */
  static async createVersion(
    agentId: string,
    config: AgentConfig,
    createdBy: string,
    label?: string
  ): Promise<{ versionId: string; versionNumber: number } | null> {
    const supabase = getSupabase();

    // Find current max version number for this agent
    const { data: latest } = await supabase
      .from('agent_versions')
      .select('version_number')
      .eq('agent_id', agentId)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latest?.version_number ?? 0) + 1;
    const cleanConfig = AgentService.stripCredentials(config);

    const { data, error } = await supabase
      .from('agent_versions')
      .insert([{
        agent_id: agentId,
        version_number: nextVersion,
        config_snapshot: cleanConfig,
        label: label ?? `v${nextVersion}`,
        created_by: createdBy,
        created_at: new Date().toISOString(),
      }])
      .select('id, version_number')
      .single();

    if (error || !data) {
      console.error('AgentService.createVersion error:', error);
      return null;
    }

    return { versionId: data.id, versionNumber: data.version_number };
  }

  /**
   * Mark a version as the published (live) version for an agent.
   * Also invalidates the AgentService cache for that agent.
   */
  static async publishVersion(agentId: string, versionId: string): Promise<boolean> {
    const supabase = getSupabase();
    const { error } = await supabase
      .from('agents')
      .update({ published_version_id: versionId, updated_at: new Date().toISOString() })
      .eq('id', agentId);

    if (error) {
      console.error('AgentService.publishVersion error:', error);
      return false;
    }

    AgentService.invalidate(agentId);
    return true;
  }

  /**
   * List saved versions for an agent (newest first).
   */
  static async listVersions(agentId: string): Promise<Array<{
    id: string;
    versionNumber: number;
    label: string;
    createdAt: string;
    createdBy: string;
  }>> {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('agent_versions')
      .select('id, version_number, label, created_at, created_by')
      .eq('agent_id', agentId)
      .order('version_number', { ascending: false })
      .limit(50);

    if (error || !data) return [];
    return data.map((r: any) => ({
      id: r.id,
      versionNumber: r.version_number,
      label: r.label,
      createdAt: r.created_at,
      createdBy: r.created_by,
    }));
  }

  /**
   * Preview stats: how large is the cache right now.
   * Useful for health-check endpoints.
   */
  static cacheStats(): { size: number; maxSize: number; ttlMs: number } {
    return { size: agentCache.size, maxSize: CACHE_MAX_SIZE, ttlMs: CACHE_TTL_MS };
  }
}
