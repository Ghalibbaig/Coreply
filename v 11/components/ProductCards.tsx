import React, { useEffect, useState } from 'react';
import { z } from 'zod';

const https = z.string().url().refine(value => new URL(value).protocol === 'https:');
const catalog = z.array(z.object({
    name: z.string(), link: https, price: z.string().optional(), image: https.optional().catch(undefined),
    inStock: z.boolean().optional(), addId: z.number().int().positive().optional(),
}));

export function ProductCards({ workspace, agent, search, preview, close }: {
    workspace: string; agent: string; search: string; preview: boolean; close: () => void;
}) {
    const [products, setProducts] = useState<z.infer<typeof catalog>>();
    const [error, setError] = useState('');
    const [limit, setLimit] = useState(3);
    const [retry, setRetry] = useState(0);
    const [opened, setOpened] = useState<number[]>([]);
    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            setError('');
            setProducts(undefined);
            const res = await fetch('/api/public/products', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
                body: JSON.stringify({ workspace_id: workspace, agent_id: agent, query: search }),
            });
            if (!res.ok) throw new Error('Store unavailable');
            const items = catalog.parse((await res.json()).products);
            if (!controller.signal.aborted) setProducts(items);
        }
        load().catch(() => {
            if (!controller.signal.aborted) setError(preview ? 'Preview requires a live agent with a connected store.' : 'Could not load the catalog.');
        });
        return () => controller.abort();
    }, [workspace, agent, search, retry, preview]);

    return <section aria-label="Products" className="grid gap-2 text-sm">
        <div className="flex justify-between"><strong>Products</strong><button onClick={close}>Close</button></div>
        {error ? <p role="alert">{error} <button className="underline" onClick={() => setRetry(n => n+1)}>Retry</button></p>
            : !products ? <p role="status">Loading products…</p> : !products.length && <p>No products found. Try another search.</p>}
        {products?.slice(0, limit).map(p => <article key={p.link} className="min-w-0 rounded-xl border p-3">
            {p.image && <img src={p.image} alt="" loading="lazy" className="mb-2 h-28 w-full object-contain" onError={e => { e.currentTarget.hidden = true; }} />}
            <strong className="block break-words">{p.name}</strong>
            <p>{p.price} {p.inStock === false ? 'Out of stock' : ''}</p>
            <a href={p.link} target="_blank" rel="noopener noreferrer" className="underline">View details and options</a>
            {p.addId && !preview && <form action={p.link} method="post" target="_blank" rel="noopener" className="mt-2 flex flex-wrap gap-2"
                onSubmit={() => setOpened(ids => [...ids, p.addId!])}>
                <input type="hidden" name="add-to-cart" value={p.addId} />
                <input type="number" aria-label="Quantity" name="quantity" min={1} required defaultValue={1} className="w-16 rounded border bg-transparent px-2" />
                <button className="rounded-lg bg-primary-600 px-3 py-2 text-white disabled:opacity-60" disabled={opened.includes(p.addId)}>
                    {opened.includes(p.addId) ? 'Check cart in store' : 'Add to cart in store ↗'}
                </button>
            </form>}
        </article>)}
        {products && products.length > limit && <button onClick={() => setLimit(limit + 3)}>Show more</button>}
    </section>;
}
