/**
 * shopifyAdapter.ts — Shopify Admin API integration.
 *
 * Uses the Shopify Admin REST API (2024-01) with a custom app access token.
 * BYOK — user provides their own Shopify credentials.
 *
 * Credentials stored in workspace_channel_configs (channel_type = 'shopify'):
 *   { shopUrl: 'your-store.myshopify.com', accessToken: 'shpat_...' }
 */

export interface ShopifyProduct {
  id: number;
  title: string;
  body_html: string;
  status: string;
  price: string;        // From first variant
  image_url?: string;   // From first image
  variants_count: number;
  handle?: string;
  published?: boolean;
}

export interface ShopifyOrder {
  id: number;
  name: string;        // e.g. "#1001"
  financial_status: string;
  fulfillment_status: string | null;
  total_price: string;
  created_at: string;
  line_items: Array<{ title: string; quantity: number; price: string }>;
}

const API_VERSION = '2024-01';

export class ShopifyAdapter {
  private baseUrl: string;
  private headers: Record<string, string>;

  constructor(shopUrl: string, accessToken: string) {
    // Normalise shop URL — strip protocol if present
    const host = shopUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    this.baseUrl = `https://${host}/admin/api/${API_VERSION}`;
    this.headers = {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Fetch product catalog, optionally filtering by title keyword.
   */
  async getProducts(search?: string, limit = 20): Promise<ShopifyProduct[]> {
    try {
      const url = new URL(`${this.baseUrl}/products.json`);
      url.searchParams.set('limit', String(Math.min(limit, 250)));
      url.searchParams.set('fields', 'id,title,body_html,status,variants,images,handle,published_at');
      if (search) url.searchParams.set('title', search);

      const res = await fetch(url.toString(), { headers: this.headers });
      if (!res.ok) return [];

      const data: any = await res.json();
      return (data.products || []).map((p: any) => ({
        id:             p.id,
        title:          p.title,
        body_html:      p.body_html || '',
        status:         p.status,
        price:          p.variants?.[0]?.price || '0.00',
        image_url:      p.images?.[0]?.src,
        variants_count: (p.variants || []).length,
        handle: p.handle,
        published: Boolean(p.published_at),
      }));
    } catch (err: any) {
      console.error('[ShopifyAdapter] getProducts error:', err.message);
      return [];
    }
  }

  /**
   * Get the status of a single order by order name (e.g. "1001") or ID.
   */
  async getOrderStatus(orderNameOrId: string): Promise<ShopifyOrder | null> {
    try {
      // Try by name first (prepend # if numeric)
      const name = /^\d+$/.test(orderNameOrId) ? `#${orderNameOrId}` : orderNameOrId;
      const url = new URL(`${this.baseUrl}/orders.json`);
      url.searchParams.set('name', name);
      url.searchParams.set('fields', 'id,name,financial_status,fulfillment_status,total_price,created_at,line_items');
      url.searchParams.set('limit', '1');

      const res = await fetch(url.toString(), { headers: this.headers });
      if (!res.ok) return null;

      const data: any = await res.json();
      const order = data.orders?.[0];
      if (!order) return null;

      return {
        id:                 order.id,
        name:               order.name,
        financial_status:   order.financial_status,
        fulfillment_status: order.fulfillment_status,
        total_price:        order.total_price,
        created_at:         order.created_at,
        line_items:         (order.line_items || []).map((li: any) => ({
          title:    li.title,
          quantity: li.quantity,
          price:    li.price,
        })),
      };
    } catch (err: any) {
      console.error('[ShopifyAdapter] getOrderStatus error:', err.message);
      return null;
    }
  }

  /**
   * Format products as a concise context string for LLM injection.
   */
  static formatProductsForContext(products: ShopifyProduct[]): string {
    if (products.length === 0) return '';
    return '=== SHOPIFY PRODUCT CATALOG ===\n' +
      products.map(p =>
        `• ${p.title} — $${p.price}${p.status !== 'active' ? ` [${p.status}]` : ''}`
      ).join('\n');
  }
}
