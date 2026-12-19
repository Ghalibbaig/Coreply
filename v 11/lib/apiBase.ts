/** Browser calls on coreply.my must hit the API host. Relative /api is the SPA on static hosting. */
export function apiUrl(path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (typeof window === 'undefined') return normalized;
    const host = window.location.hostname;
    if (host === 'coreply.my' || host === 'www.coreply.my') {
        return `https://api.coreply.my${normalized}`;
    }
    return normalized;
}
