// Run against a local Vite preview (port 3218 by default).
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const base = process.env.TEST_URL || 'http://127.0.0.1:3218';
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox'],
  });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, devices['iPhone 13'].viewport]) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      const backendRequests = [];
      const pageErrors = [];
      page.on('request', request => {
        const url = new URL(request.url());
        if (/\.supabase\.co$/i.test(url.hostname) || url.pathname.startsWith('/.netlify/functions/')) {
          backendRequests.push(url.pathname);
        }
      });
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(base);
      await page.locator('#gallery .arc-reel').first().waitFor();
      assert.ok(await page.locator('#packages').getByText(/₹[\d,]+/).count());
      assert.ok(await page.locator('#testimonials').getByRole('button', { name: /Read original review/i }).count());
      assert.ok(await page.getByRole('link', { name: 'Chat on WhatsApp' }).getAttribute('href').then(href => href.startsWith('https://wa.me/')));
      await page.locator('#home').getByRole('button', { name: 'Book now' }).click();
      await page.getByRole('dialog', { name: 'Book a reel shoot' }).waitFor();
      await page.goto(new URL('/monthly-gallery', base).href);
      await page.getByRole('heading', { name: 'Moments of the Month.' }).waitFor();
      await page.getByText('No highlights have been published for this month yet.').waitFor();
      await page.goto(new URL('/admin', base).href);
      await page.getByRole('heading', { name: 'Content editing is paused' }).waitFor();
      assert.equal(await page.locator('form, input[type=password]').count(), 0);
      assert.deepEqual(backendRequests, []);
      assert.deepEqual(pageErrors, []);
      await page.close();
      console.log('Public/static and admin checks passed at width', viewport.width);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
