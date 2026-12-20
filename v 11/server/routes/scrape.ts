import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { verifyAuth } from '../middleware/auth.js';
import { scrapeWebsite, WebsiteScrapeError } from '../services/websiteScraper.js';

const router = Router();
const scrapeRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

router.post('/website', verifyAuth, async (req: Request, res: Response) => {
  const parsed = scrapeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'A valid website URL is required.' });
  }

  try {
    const page = await scrapeWebsite(parsed.data.url);
    return res.json(page);
  } catch (error) {
    if (error instanceof WebsiteScrapeError) {
      return res.status(error.statusCode).json({ error: error.message });
    }

    console.error('Website import failed:', error);
    return res.status(502).json({ error: 'The website could not be imported. Please try again.' });
  }
});

export default router;
