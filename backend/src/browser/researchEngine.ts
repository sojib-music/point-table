import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { validateSafeUrl } from '../security/ssrfGuard';

export class AutonomousResearchEngine {
  private browser: Browser | null = null;

  async initBrowser(): Promise<Browser> {
    const remoteWorkerUrl = process.env.BROWSER_WORKER_URL;
    const workerToken = process.env.BROWSER_WORKER_TOKEN;

    if (remoteWorkerUrl) {
      // Connect to remote Browserless / remote chromium worker
      const endpoint = workerToken ? `${remoteWorkerUrl}?token=${workerToken}` : remoteWorkerUrl;
      return await chromium.connect(endpoint);
    } else {
      // Local chromium instance with sandbox flags
      return await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      });
    }
  }

  async runDiscovery(targetUrl: string, onProgress: (event: string, meta: any) => Promise<void>) {
    await validateSafeUrl(targetUrl);
    await onProgress('VALIDATING_URL', { url: targetUrl });

    this.browser = await this.initBrowser();
    const context: BrowserContext = await this.browser.newContext({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) AI-Website-Intelligence-Engine/1.0',
      viewport: { width: 412, height: 915 } // Android mobile default viewport
    });

    const page: Page = await context.newPage();

    try {
      await onProgress('OPENING_WEBSITE', { url: targetUrl });
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

      // Scan Links
      await onProgress('DISCOVERING_PAGES', { status: 'Scanning DOM navigation' });
      const internalLinks = await page.evaluate((origin) => {
        const anchors = Array.from(document.querySelectorAll('a[href]'));
        const links = new Set<string>();
        anchors.forEach(a => {
          const href = (a as HTMLAnchorElement).href;
          if (href.startsWith(origin) && !href.includes('#')) {
            links.add(href);
          }
        });
        return Array.from(links).slice(0, 15); // exploration limit
      }, new URL(targetUrl).origin);

      // Feature scanning
      await onProgress('ANALYZING_FEATURES', { pagesFound: internalLinks.length });
      const features = await page.evaluate(() => {
        const discovered = [];
        if (document.querySelector('form input[type="password"]')) {
          discovered.push({ name: 'Authentication Gate', purpose: 'User login or registration form', status: 'CONFIRMED' });
        }
        if (document.querySelector('input[type="search"], input[name*="search"]')) {
          discovered.push({ name: 'Site Search', purpose: 'Content discovery and filtering', status: 'CONFIRMED' });
        }
        if (document.querySelector('input[type="file"]')) {
          discovered.push({ name: 'File Uploader', purpose: 'Binary and asset ingestion', status: 'CONFIRMED' });
        }
        return discovered;
      });

      return {
        pages: internalLinks,
        features: features
      };
    } finally {
      await context.close();
      if (this.browser) await this.browser.close();
    }
  }
}
