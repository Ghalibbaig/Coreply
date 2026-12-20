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
import { z } from 'zod';

const publicProducts = z.array(z.object({
  id: z.number().int().positive(), name: z.string(), permalink: z.string().url(),
  type: z.string(), is_in_stock: z.boolean(), is_purchasable: z.boolean(),
  images: z.array(z.object({ src: z.string() })),
  prices: z.object({ price: z.string(), currency_code: z.string(), currency_minor_unit: z.number() }),
}));

export async function storefrontProducts(workspace: string, query: string) {
  const woo = await ChannelKeyManager.getChannelConfig(workspace, 'woocommerce');
  const store = z.object({ storeUrl: z.string().url() }).safeParse(woo?.credentials);
  if (store.success) {
    const base = new URL(store.data.storeUrl);
    if (base.protocol !== 'https:' || base.username || base.password) throw new Error('Invalid store URL');
    const url = new URL(`${base.pathname.replace(/\/$/, '')}/wp-json/wc/store/v1/products`, base.origin);
    url.searchParams.set('per_page', '9');
    if (query) url.searchParams.set('search', query);
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Store returned ${response.status}`);
    return publicProducts.parse(await response.json()).filter(p => new URL(p.permalink).origin === base.origin).map(p => ({
      name: p.name, image: p.images[0]?.src, link: p.permalink,
      price: p.type === 'simple' && /^\d+$/.test(p.prices.price)
        ? new Intl.NumberFormat('en', { style: 'currency', currency: p.prices.currency_code })
          .format(Number(p.prices.price) / 10 ** p.prices.currency_minor_unit) : undefined,
      inStock: p.is_in_stock,
      addId: p.type === 'simple' && p.is_in_stock && p.is_purchasable ? p.id : undefined,
    }));
  }
  const shop = await ChannelKeyManager.getChannelConfig(workspace, 'shopify');
  const credentials = z.object({ shopUrl: z.string(), accessToken: z.string() }).safeParse(shop?.credentials);
  if (!credentials.success) return null;
  const { shopUrl, accessToken } = credentials.data;
  const origin = new URL(`https://${shopUrl.replace(/^https?:\/\//, '')}`).origin;
  const products = await new ShopifyAdapter(shopUrl, accessToken).getProducts(query || undefined, 9);
  return products.filter(p => p.published && p.status === 'active' && p.handle).map(p => ({
    name: p.title, image: p.image_url, link: `${origin}/products/${encodeURIComponent(p.handle!)}`,
  }));
}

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
