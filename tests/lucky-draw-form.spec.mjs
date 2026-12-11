import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright';

const FAKE_SHEET_URL = 'https://script.google.com/macros/s/fake-lucky-draw-test/exec';
const TARGET_PATH = '/events/manufacturing-summit-2026/lucky-draw';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4329;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for dev server at ${url}`);
}

async function startDevServer(port) {
  const astroBin = path.resolve('node_modules/astro/astro.js');
  const child = spawn(process.execPath, [astroBin, 'dev', '--port', String(port), '--host', '127.0.0.1'], {
    env: {
      ...process.env,
      PUBLIC_LUCKY_DRAW_OPEN: 'true',
      PUBLIC_LUCKY_DRAW_SHEET_URL: FAKE_SHEET_URL,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let logs = '';
  child.stdout?.on('data', (chunk) => {
    logs += chunk.toString();
  });
  child.stderr?.on('data', (chunk) => {
    logs += chunk.toString();
  });

  const targetUrl = `http://127.0.0.1:${port}${TARGET_PATH}`;
  try {
    await waitForServer(targetUrl);
  } catch (err) {
    child.kill('SIGTERM');
    throw new Error(`${err.message}\nServer logs:\n${logs}`);
  }

  return { child, targetUrl };
}

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function resetAndLoad(page, url) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#lucky-draw-root[data-ld-screen="form"]');
}

async function selectOption(page, name, value) {
  await page.locator(`label.ld-poll-option:has(input[name="${name}"][value="${value}"])`).click();
}

async function run() {
  const port = await getFreePort();
  console.log(`Starting Astro dev server on port ${port} for Lucky Draw tests...`);
  const { child, targetUrl } = await startDevServer(port);
  const browser = await launchBrowser();

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      process.stdout.write(`  * ${name} ... `);
      await fn(page);
      console.log('PASS');
      passed++;
    } catch (err) {
      console.log('FAIL');
      console.error(err);
      failed++;
    } finally {
      await context.close();
    }
  }

  try {
    await test('(c) invalid mobile is blocked and does not POST', async (page) => {
      let postCount = 0;
      await page.route(FAKE_SHEET_URL, async (route) => {
        postCount++;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, status: 'entered' }) });
      });

      await resetAndLoad(page, targetUrl);
      await page.fill('#ld-name', 'Aarav Mehta');
      await page.fill('#ld-phone', '12345');
      await selectOption(page, 'role', 'role_plant_ops');
      await selectOption(page, 'industry', 'industry_auto');
      await selectOption(page, 'size', 'size_100_500');
      await selectOption(page, 'pain', 'pain_paperwork');
      await selectOption(page, 'next', 'next_demo');
      await page.check('#ld-consent');
      await page.click('#ld-submit-btn');

      const phoneError = await page.locator('#ld-phone-error').textContent();
      assert.equal(await page.locator('#ld-phone-error').isVisible(), true);
      assert.ok(phoneError && phoneError.includes('10-digit Indian mobile'));
      assert.equal(postCount, 0);
    });

    await test('(d) missing lead question is blocked with inline error', async (page) => {
      let postCount = 0;
      await page.route(FAKE_SHEET_URL, async (route) => {
        postCount++;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, status: 'entered' }) });
      });

      await resetAndLoad(page, targetUrl);
      await page.fill('#ld-name', 'Aarav Mehta');
      await page.fill('#ld-phone', '9876543210');
      await selectOption(page, 'role', 'role_it_digital');
      await selectOption(page, 'industry', 'industry_process');
      await selectOption(page, 'size', 'size_500_2000');
      await selectOption(page, 'pain', 'pain_disconnected');
      // Intentionally leave 'next' unanswered
      await page.check('#ld-consent');
      await page.click('#ld-submit-btn');

      assert.equal(await page.locator('#ld-next-error').isVisible(), true);
      assert.equal((await page.locator('#ld-next-error').textContent())?.trim(), 'Please choose one');
      assert.equal(postCount, 0);
    });

    await test('(a & b) submitting with no email succeeds and POST body matches contract', async (page) => {
      let capturedBody = null;
      let capturedContentType = null;
      await page.route(FAKE_SHEET_URL, async (route) => {
        const req = route.request();
        capturedContentType = req.headers()['content-type'] ?? null;
        capturedBody = JSON.parse(req.postData() || '{}');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, status: 'entered' }),
        });
      });

      await resetAndLoad(page, targetUrl);

      // Verify updated form copy & field labels
      const emailLabel = await page.locator('label[for="ld-email"]').textContent();
      assert.ok(emailLabel?.includes('Email (optional)'));
      const submitText = await page.locator('#ld-submit-label').textContent();
      assert.equal(submitText?.trim(), 'Enter the Draw');
      const cardText = (await page.locator('#lucky-draw-root').textContent()) || '';
      assert.ok(!/\bvotes?\b/i.test(cardText), 'Form should not mention votes');
      assert.ok(!/\bpoll\b/i.test(cardText), 'Form should not mention poll');

      await page.fill('#ld-name', 'Aarav Mehta');
      await page.fill('#ld-phone', '+91 98765 43210');
      // Leave email empty
      await selectOption(page, 'role', 'role_founder_cxo');
      await selectOption(page, 'industry', 'industry_engineering');
      await selectOption(page, 'size', 'size_2000_plus');
      await selectOption(page, 'pain', 'pain_quoting');
      await selectOption(page, 'next', 'next_case_studies');
      await page.check('#ld-consent');

      await fs.mkdir('scratch-screenshots', { recursive: true });
      const submitTime = Date.now();
      await page.click('#ld-submit-btn');

      await page.waitForSelector('#lucky-draw-root[data-ld-screen="entered"]');
      assert.equal(await page.locator('#ld-panel-success').isVisible(), true);
      assert.equal(
        await page.locator('#ld-panel-success').evaluate((el) => el.classList.contains('is-playing')),
        true,
        'Expected #ld-panel-success to have .is-playing after fresh entered submit',
      );
      assert.equal((await page.locator('#ld-ticket-name').textContent())?.trim(), 'Aarav');

      const waitUntilOffset = async (targetMs) => {
        const remaining = targetMs - (Date.now() - submitTime);
        if (remaining > 0) await page.waitForTimeout(remaining);
      };

      await waitUntilOffset(400);
      await page.screenshot({ path: 'scratch-screenshots/lucky-draw-0.4s.png' });

      await waitUntilOffset(1200);
      await page.screenshot({ path: 'scratch-screenshots/lucky-draw-1.2s.png' });

      await waitUntilOffset(2600);
      await page.screenshot({ path: 'scratch-screenshots/lucky-draw-2.6s.png' });

      // Heading must become visible with opacity 1 within 4s of submit
      await page.waitForFunction(
        () => {
          const h = document.getElementById('ld-success-heading');
          if (!h) return false;
          const style = getComputedStyle(h);
          return style.visibility !== 'hidden' && Number(style.opacity) > 0.95;
        },
        undefined,
        { timeout: 1400 },
      );

      assert.equal((await page.locator('#ld-success-heading').textContent())?.trim(), "You're in the draw.");
      const successText = (await page.locator('#ld-panel-success').textContent()) || '';
      assert.ok(successText.includes("You're in the draw. Winners are picked at our booth."));

      assert.ok(capturedBody, 'Expected POST request to be intercepted');
      assert.equal(capturedContentType, 'text/plain;charset=utf-8');
      assert.equal(capturedBody.name, 'Aarav Mehta');
      assert.equal(capturedBody.mobile, '9876543210');
      assert.equal(capturedBody.email, '');
      assert.equal('poll1' in capturedBody, false);
      assert.equal('poll2' in capturedBody, false);

      assert.deepEqual(Object.keys(capturedBody.answers).sort(), ['industry', 'next', 'pain', 'role', 'size']);
      assert.deepEqual(capturedBody.answers, {
        role: 'Founder / CXO',
        industry: 'Engineering & capital goods',
        size: '2,000+',
        pain: 'Slow quoting & customer response',
        next: 'Case studies by email',
      });
      assert.equal(capturedBody.website, '');
      assert.equal(typeof capturedBody.t, 'number');
      assert.ok(
        capturedBody.t >= 0 && capturedBody.t < 600000,
        `Expected elapsed ms t in [0, 600000), got ${capturedBody.t}`,
      );
      assert.equal(typeof capturedBody.src, 'string');
      assert.equal(typeof capturedBody.device, 'string');
      assert.ok(capturedBody.device.length > 0);
      assert.equal(typeof capturedBody.ua, 'string');
      assert.ok(capturedBody.ua.length > 0);
    });

    await test('(e) duplicate response shows the success screen', async (page) => {
      await page.route(FAKE_SHEET_URL, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, status: 'duplicate' }),
        });
      });

      await resetAndLoad(page, targetUrl);
      await page.fill('#ld-name', 'Priya Sharma');
      await page.fill('#ld-phone', '9123456789');
      await page.fill('#ld-email', 'priya@example.com');
      await selectOption(page, 'role', 'role_supply_chain');
      await selectOption(page, 'industry', 'industry_fmcg');
      await selectOption(page, 'size', 'size_under_100');
      await selectOption(page, 'pain', 'pain_quality');
      await selectOption(page, 'next', 'next_just_draw');
      await page.check('#ld-consent');
      await page.click('#ld-submit-btn');

      await page.waitForSelector('#lucky-draw-root[data-ld-screen="entered"]');
      assert.equal(await page.locator('#ld-panel-success').isVisible(), true);
      assert.equal(
        await page.locator('#ld-panel-success').evaluate((el) => el.classList.contains('is-playing')),
        false,
        'Duplicate response must NOT add .is-playing',
      );
      const heading = await page.locator('#ld-success-heading').textContent();
      assert.equal(heading?.trim(), "You've already entered. Your entry is safe.");
      const note = await page.locator('#ld-success-note').textContent();
      assert.equal(note?.trim(), "You're in the draw. Winners are picked at our booth.");

      // Reload page to verify localStorage already-entered revisit path also skips .is-playing
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('#lucky-draw-root[data-ld-screen="entered"]');
      assert.equal(await page.locator('#ld-panel-success').isVisible(), true);
      assert.equal(
        await page.locator('#ld-panel-success').evaluate((el) => el.classList.contains('is-playing')),
        false,
        'Already-entered localStorage revisit must NOT add .is-playing',
      );
    });

    await test('(f) simulated honeypot autofill sends non-empty website and shows success screen', async (page) => {
      let capturedBody = null;
      await page.route(FAKE_SHEET_URL, async (route) => {
        capturedBody = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, status: 'entered' }),
        });
      });

      await resetAndLoad(page, targetUrl);

      // Verify hardened DOM attributes on honeypot input
      const hp = page.locator('#ld-hp');
      assert.equal(await hp.getAttribute('name'), 'hp_contact_ref');
      assert.equal(await hp.getAttribute('autocomplete'), 'off');
      assert.equal(await hp.getAttribute('tabindex'), '-1');
      assert.equal(await hp.getAttribute('aria-hidden'), 'true');

      await page.fill('#ld-name', 'Autofill Bot');
      await page.fill('#ld-phone', '9876543210');
      await selectOption(page, 'role', 'role_other');
      await selectOption(page, 'industry', 'industry_other');
      await selectOption(page, 'size', 'size_100_500');
      await selectOption(page, 'pain', 'pain_visibility');
      await selectOption(page, 'next', 'next_demo');
      await page.check('#ld-consent');

      // Simulate browser autofill populating the hidden honeypot input
      await page.evaluate(() => {
        const el = document.querySelector('input[name="hp_contact_ref"]');
        if (el instanceof HTMLInputElement) {
          el.value = 'https://autofill.example';
        }
      });

      await page.click('#ld-submit-btn');

      await page.waitForSelector('#lucky-draw-root[data-ld-screen="entered"]');
      assert.equal(await page.locator('#ld-panel-success').isVisible(), true);
      assert.ok(capturedBody, 'Expected POST request to be intercepted');
      assert.equal(capturedBody.website, 'https://autofill.example');
    });
  } finally {
    await browser.close();
    child.kill('SIGTERM');
  }

  console.log(`\nLucky Draw Form Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
