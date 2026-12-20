export async function importWebsite(url: string, headers: Record<string, string>) {
    const base = import.meta.env.VITE_BACKEND_URL?.replace(/\/+$/, '') || '';
    const response = await fetch(`${base}/api/scrape/website`, {
        method: 'POST', headers, body: JSON.stringify({ url }),
    });
    const result: { content?: string; title?: string; url?: string; links?: string[]; error?: string } = await response.json();
    if (!response.ok) throw new Error(result.error || `Website import failed (HTTP ${response.status}).`);
    if (typeof result.content !== 'string' || !result.content.trim() || !Array.isArray(result.links)) {
        throw new Error('The website importer returned an invalid response.');
    }
    return { content: result.content, links: result.links, title: result.title || '', url: result.url || url };
}
