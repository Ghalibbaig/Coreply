import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const REQUEST_TIMEOUT_MS = 12_000;

export class WebsiteScrapeError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'WebsiteScrapeError';
  }
}

function isPublicIpv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some(value => !Number.isInteger(value) || value < 0 || value > 255)) {
    return false;
  }

  const [first, second, third] = octets;
  if (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first >= 224 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && (second === 0 || second === 168)) ||
    (first === 192 && second === 88 && third === 99) ||
    (first === 198 && (second === 18 || second === 19 || second === 51)) ||
    (first === 203 && second === 0 && third === 113)
  ) {
    return false;
  }

  return true;
}

function validateUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new WebsiteScrapeError('Enter a valid website URL.', 400);
  }

  const hostname = url.hostname.toLowerCase();
  const defaultPort = url.protocol === 'https:' ? '443' : '80';
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.username ||
    url.password ||
    (url.port && url.port !== defaultPort) ||
    !hostname.includes('.') ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.test') ||
    hostname.endsWith('.invalid') ||
    hostname.endsWith('.example')
  ) {
    throw new WebsiteScrapeError('Only public HTTP or HTTPS website URLs can be imported.', 400);
  }

  return url;
}

async function resolvePublicIpv4(url: URL): Promise<string> {
  if (url.hostname.startsWith('[') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname)) {
    throw new WebsiteScrapeError('IP-address URLs cannot be imported. Enter the website domain instead.', 400);
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookup(url.hostname, { all: true, verbatim: true });
  } catch {
    throw new WebsiteScrapeError('The website domain could not be resolved.', 422);
  }

  const ipv4Addresses = addresses
    .filter(address => address.family === 4)
    .map(address => address.address);

  if (ipv4Addresses.length === 0 || ipv4Addresses.some(address => !isPublicIpv4(address))) {
    throw new WebsiteScrapeError('The website must resolve to a public IPv4 address.', 400);
  }

  return ipv4Addresses[0];
}

interface FetchResponse {
  statusCode: number;
  location?: string;
  contentType: string;
  body: string;
}

function requestPage(url: URL, address: string): Promise<FetchResponse> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html, text/plain;q=0.9',
          'User-Agent': 'CoReplyWebsiteImporter/1.0',
        },
        timeout: REQUEST_TIMEOUT_MS,
        maxHeaderSize: 16 * 1024,
        lookup: (_hostname, options, callback) => {
          if (options && typeof options === 'object' && 'all' in options && options.all) {
            callback(null, [{ address, family: 4 }]);
            return;
          }
          callback(null, address, 4);
        },
      },
      response => {
        const statusCode = response.statusCode || 0;
        const location = response.headers.location;
        const contentType = String(response.headers['content-type'] || '').toLowerCase();

        if ([301, 302, 303, 307, 308].includes(statusCode)) {
          clearTimeout(deadline);
          response.resume();
          resolve({ statusCode, location, contentType, body: '' });
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          clearTimeout(deadline);
          response.resume();
          reject(new WebsiteScrapeError(`The website returned HTTP ${statusCode}.`, 422));
          return;
        }

        if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
          clearTimeout(deadline);
          response.resume();
          reject(new WebsiteScrapeError('The URL did not return an HTML or plain-text page.', 415));
          return;
        }

        let size = 0;
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer | string) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += buffer.length;
          if (size > MAX_RESPONSE_BYTES) {
            request.destroy(new WebsiteScrapeError('The webpage is too large to import (2 MB maximum).', 413));
            return;
          }
          chunks.push(buffer);
        });
        response.on('end', () => {
          clearTimeout(deadline);
          resolve({
            statusCode,
            contentType,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
        response.on('error', error => {
          clearTimeout(deadline);
          reject(error);
        });
      }
    );

    const deadline = setTimeout(() => {
      request.destroy(new WebsiteScrapeError('The website took too long to respond.', 504));
    }, REQUEST_TIMEOUT_MS);
    request.on('error', error => {
      clearTimeout(deadline);
      reject(error);
    });
    request.end();
  });
}

function decodeHtmlEntities(text: string): string {
  const namedEntities: Record<string, string> = {
    amp: '&',
    apos: "'",
    bull: '•',
    copy: '©',
    gt: '>',
    hellip: '…',
    ldquo: '"',
    lsquo: "'",
    lt: '<',
    mdash: '—',
    nbsp: ' ',
    ndash: '–',
    quot: '"',
    rdquo: '"',
    reg: '®',
    rsquo: "'",
  };

  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, value: string) => {
    if (value.startsWith('#x') || value.startsWith('#X')) {
      const codePoint = Number.parseInt(value.slice(2), 16);
      return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity;
    }
    if (value.startsWith('#')) {
      const codePoint = Number.parseInt(value.slice(1), 10);
      return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity;
    }
    return namedEntities[value.toLowerCase()] ?? entity;
  });
}

export interface ParsedWebsitePage {
  title: string;
  content: string;
  links: string[];
}

export function parseWebsiteHtml(html: string, pageUrl: string): ParsedWebsitePage {
  const title = decodeHtmlEntities(
    html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]?.replace(/<[^>]*>/g, ' ').trim() || ''
  );
  const links: string[] = [];
  const anchorPattern = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))[^>]*>/gi;
  for (const match of html.matchAll(anchorPattern)) {
    const href = decodeHtmlEntities(match[1] ?? match[2] ?? match[3] ?? '').trim();
    try {
      const link = new URL(href, pageUrl);
      if (
        (link.protocol === 'http:' || link.protocol === 'https:') &&
        link.hostname === new URL(pageUrl).hostname &&
        !link.username &&
        !link.password
      ) {
        link.hash = '';
        links.push(link.toString());
      }
    } catch {
      continue;
    }
  }

  const text = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|header|form|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|article|section|main|tr|blockquote)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const content = decodeHtmlEntities(text)
    .replace(/[\t \f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title: title.slice(0, 300),
    content,
    links: Array.from(new Set(links)).slice(0, 100),
  };
}

export async function scrapeWebsite(target: string): Promise<ParsedWebsitePage & { url: string }> {
  let url = validateUrl(target);

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    const address = await resolvePublicIpv4(url);
    const response = await requestPage(url, address);

    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      if (!response.location || redirectCount === MAX_REDIRECTS) {
        throw new WebsiteScrapeError('The website redirected too many times.', 422);
      }
      url = validateUrl(new URL(response.location, url).toString());
      continue;
    }

    const page = response.contentType.includes('text/html')
      ? parseWebsiteHtml(response.body, url.toString())
      : { title: '', content: decodeHtmlEntities(response.body).trim(), links: [] };

    if (page.content.length < 50) {
      throw new WebsiteScrapeError('Not enough readable text was found on this page.', 422);
    }

    return { ...page, url: url.toString() };
  }

  throw new WebsiteScrapeError('The website could not be imported.', 422);
}
