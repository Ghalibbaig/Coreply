/**
 * woocommerceAdapter.ts — WooCommerce REST API integration.
 *
 * Uses the WooCommerce REST API v3 with Consumer Key + Secret (Basic Auth).
 * BYOK — user provides their own WooCommerce credentials.
 *
 * Credentials stored in workspace_channel_configs (channel_type = 'woocommerce'):
 *   { storeUrl: 'https://your-site.com', consumerKey: 'ck_...', consumerSecret: 'cs_...' }
 */

export interface WooProduct {
  id: number;
  name: string;
  regular_price: string;
  sale_price: string;
  price: string;
  status: string;
  description: string;
  short_description: string;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  images: Array<{ src: string }>;
}

export interface WooOrder {
  id: number;
  number: string;
  status: string;
  total: string;
  date_created: string;
  line_items: Array<{ name: string; quantity: number; price: string }>;
  billing: { first_name: string; last_name: string; email: string };
}

export class WooCommerceAdapter {
  private baseUrl: string;
  private authHeader: string;

  constructor(storeUrl: string, consumerKey: string, consumerSecret: string) {
    const host = storeUrl.replace(/\/$/, '');
    this.baseUrl   = `${host}/wp-json/wc/v3`;
    this.authHeader = `Basic ${Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64')}`;
  }

  /**
   * Fetch published products, optionally filtered by search keyword.
   */
  async getProducts(search?: string, limit = 20): Promise<WooProduct[]> {
    try {
      const url = new URL(`${this.baseUrl}/products`);
      url.searchParams.set('per_page', String(Math.min(limit, 100)));
      url.searchParams.set('status', 'publish');
      if (search) url.searchParams.set('search', search);

      const res = await fetch(url.toString(), {
        headers: { Authorization: this.authHeader, 'Content-Type': 'application/json' },
      });
      if (!res.ok) return [];

      const data: any = await res.json();
      return (Array.isArray(data) ? data : []).map((p: any) => ({
        id:                p.id,
        name:              p.name,
        regular_price:     p.regular_price || '',
        sale_price:        p.sale_price || '',
        price:             p.price || p.regular_price || '0.00',
        status:            p.status,
        description:       p.description || '',
        short_description: p.short_description || '',
        stock_status:      p.stock_status || 'instock',
        images:            (p.images || []).map((img: any) => ({ src: img.src })),
      }));
    } catch (err: any) {
      console.error('[WooCommerceAdapter] getProducts error:', err.message);
      return [];
    }
  }

  /**
   * Get a single order by WooCommerce order ID.
   */
  async getOrder(orderId: string | number): Promise<WooOrder | null> {
    try {
      const res = await fetch(`${this.baseUrl}/orders/${orderId}`, {
        headers: { Authorization: this.authHeader },
      });
      if (!res.ok) return null;

      const o: any = await res.json();
      return {
        id:           o.id,
        number:       o.number,
        status:       o.status,
        total:        o.total,
        date_created: o.date_created,
        line_items:   (o.line_items || []).map((li: any) => ({
          name: li.name, quantity: li.quantity, price: li.price,
        })),
        billing: {
          first_name: o.billing?.first_name || '',
          last_name:  o.billing?.last_name  || '',
          email:      o.billing?.email      || '',
        },
      };
    } catch (err: any) {
      console.error('[WooCommerceAdapter] getOrder error:', err.message);
      return null;
    }
  }

  /**
   * Format products as a concise context string for LLM injection.
   */
  static formatProductsForContext(products: WooProduct[]): string {
    if (products.length === 0) return '';
    return '=== WOOCOMMERCE PRODUCT CATALOG ===\n' +
      products.map(p =>
        `• ${p.name} — $${p.price}${p.stock_status === 'outofstock' ? ' [Out of Stock]' : ''}`
      ).join('\n');
  }
}
