/**
 * productContext.ts — Builds a product-catalog context string for LLM system prompts.
 *
 * Checks whether a workspace has Shopify or WooCommerce configured, fetches
 * their top products, and returns a formatted string to inject into the LLM
 * system prompt so the AI can answer product/pricing questions.
 *
 * Results are cached per workspace for 5 minutes to avoid API rate-limits.
 */

import { ChannelKeyManager } from './channelKeyManager.js';
import { ShopifyAdapter }     from '../adapters/shopifyAdapter.js';
import { WooCommerceAdapter } from '../adapters/woocommerceAdapter.js';

interface CacheEntry {
  context: string;
  expiry:  number;
}

const CACHE     = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Returns a product-catalog context string for the given workspace, or an empty
 * string when neither Shopify nor WooCommerce is connected.
 *
 * Safe to call unconditionally — it never throws.
 */
export async function getProductContext(workspaceId: string): Promise<string> {
  const now    = Date.now();
  const cached = CACHE.get(workspaceId);
  if (cached && cached.expiry > now) return cached.context;

  const sections: string[] = [];

  // ── Shopify ──────────────────────────────────────────────────────────────
  try {
    const shopifyCfg = await ChannelKeyManager.getChannelConfig(workspaceId, 'shopify');
    if (shopifyCfg?.credentials) {
      const creds: any = shopifyCfg.credentials;
      if (creds.shopUrl && creds.accessToken) {
        const adapter  = new ShopifyAdapter(creds.shopUrl, creds.accessToken);
        const products = await adapter.getProducts(undefined, 20);
        const block    = ShopifyAdapter.formatProductsForContext(products);
        if (block) sections.push(block);
      }
    }
  } catch (err: any) {
    console.error('[productContext] Shopify fetch error:', err.message);
  }

  // ── WooCommerce ───────────────────────────────────────────────────────────
  try {
    const wcCfg = await ChannelKeyManager.getChannelConfig(workspaceId, 'woocommerce');
    if (wcCfg?.credentials) {
      const creds: any = wcCfg.credentials;
      if (creds.storeUrl && creds.consumerKey && creds.consumerSecret) {
        const adapter  = new WooCommerceAdapter(creds.storeUrl, creds.consumerKey, creds.consumerSecret);
        const products = await adapter.getProducts(undefined, 20);
        const block    = WooCommerceAdapter.formatProductsForContext(products);
        if (block) sections.push(block);
      }
    }
  } catch (err: any) {
    console.error('[productContext] WooCommerce fetch error:', err.message);
  }

  const context = sections.join('\n\n');
  if (context) {
    CACHE.set(workspaceId, { context, expiry: now + CACHE_TTL });
  }
  return context;
}

/** Clear the product context cache for a specific workspace (e.g. after credentials update). */
export function invalidateProductCache(workspaceId: string) {
  CACHE.delete(workspaceId);
}
