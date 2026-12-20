import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWebsiteHtml, scrapeWebsite, WebsiteScrapeError } from '../services/websiteScraper.js';

test('website importer extracts readable text and same-site links', () => {
  const page = parseWebsiteHtml(
    '<html><head><title>Help &amp; Support</title><script>doNotInclude()</script></head>' +
      '<body><nav>Navigation</nav><main><h1>Shipping</h1><p>We ship worldwide &amp; delivery takes five days.</p>' +
      '<a href="/returns">Returns</a><a href="https://other.example/page">External</a></main></body></html>',
    'https://store.example/help'
  );

  assert.equal(page.title, 'Help & Support');
  assert.match(page.content, /Shipping/);
  assert.match(page.content, /worldwide & delivery/);
  assert.doesNotMatch(page.content, /doNotInclude|Navigation/);
  assert.deepEqual(page.links, ['https://store.example/returns']);
});

test('website importer rejects local addresses and non-web protocols', async () => {
  for (const url of ['http://127.0.0.1/', 'http://192.168.1.1/', 'ftp://example.com/']) {
    await assert.rejects(
      scrapeWebsite(url),
      (error: unknown) => error instanceof WebsiteScrapeError && error.statusCode === 400
    );
  }
});
