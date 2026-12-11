import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { columnCount, diffNames } from '../src/events/ticketWall.ts';

const FAKE_SHEET_URL = 'https://script.google.com/macros/s/fake-winners-test/exec';
const TARGET_PATH = '/events/manufacturing-summit-2026/lucky-draw/result';
const FINAL_SCREENSHOT_DIR = path.resolve('scratch-screenshots');
let SCREENSHOT_DIR = FINAL_SCREENSHOT_DIR;

const THREE_WINNERS = [
  { rank: 1, name: 'Ananya Deshmukh', mobile: '98XXXXX210' },
  { rank: 2, name: 'Vikramaditya Kulkarni', mobile: '97XXXXX654' },
  { rank: 3, name: 'Rohan Subramanian', mobile: '99XXXXX876' },
];

const FIRST_NAMES = [
  'Rahul', 'Priya', 'Kiran', 'Sneha', 'Amit', 'Neha', 'Suresh', 'Deepa',
  'Arjun', 'Meera', 'Karan', 'Pooja', 'Nikhil', 'Kavita', 'Siddharth', 'Divya',
  'Rajesh', 'Nisha', 'Manish', 'Swati', 'Varun', 'Anjali', 'Gaurav', 'Shruti',
  'Tarun', 'Rekha', 'Vivek', 'Isha', 'Pradeep', 'Pallavi', 'Harsh', 'Madhuri',
  'Aditya', 'Sonal', 'Nitin', 'Ritu', 'Sanjay', 'Bhavna', 'Chetan', 'Tanvi',
];

const LAST_INITIALS = ['S.', 'M.', 'P.', 'V.', 'K.', 'D.', 'N.', 'R.', 'B.', 'T.', 'G.', 'L.'];

function makeMockNames(count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const fn = FIRST_NAMES[i % FIRST_NAMES.length];
    const ln = LAST_INITIALS[Math.floor(i / FIRST_NAMES.length) % LAST_INITIALS.length];
    out.push(`${fn} ${ln}`);
  }
  return out;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4331;
      srv.close(() => resolve(port));
    });
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function startStaticServer(port, outDir) {
  const astroBin = path.resolve('node_modules/astro/astro.js');
  await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [astroBin, 'build', '--outDir', outDir],
      {
        env: {
          ...process.env,
          PUBLIC_LUCKY_DRAW_OPEN: 'true',
          PUBLIC_LUCKY_DRAW_SHEET_URL: FAKE_SHEET_URL,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let logs = '';
    child.stdout?.on('data', (c) => { logs += c.toString(); });
    child.stderr?.on('data', (c) => { logs += c.toString(); });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`astro build failed (${code}):\n${logs}`));
    });
  });

  const server = http.createServer(async (req, res) => {
    try {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(outDir, reqPath === '/' ? 'index.html' : reqPath);
      const stat = await fs.stat(filePath).catch(() => null);
      if (!stat || stat.isDirectory()) {
        const indexCandidate = path.join(filePath, 'index.html');
        const htmlCandidate = `${filePath}.html`;
        if (await fs.stat(indexCandidate).catch(() => null)) filePath = indexCandidate;
        else if (await fs.stat(htmlCandidate).catch(() => null)) filePath = htmlCandidate;
      }
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const targetUrl = `http://127.0.0.1:${port}${TARGET_PATH}`;
  return { server, targetUrl };
}

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function setupRoutes(page, { winnersPayload, ticketsPayload, ticketsStatus = 200, dynamicTicketsFn = null }) {
  const counts = { winners: 0, tickets: 0 };
  await page.route('https://script.google.com/**', async (route) => {
    const reqUrl = new URL(route.request().url());
    const action = reqUrl.searchParams.get('action');
    if (action === 'winners') {
      counts.winners++;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(winnersPayload),
      });
      return;
    }
    if (action === 'tickets') {
      counts.tickets++;
      if (dynamicTicketsFn) {
        const res = await dynamicTicketsFn(counts.tickets);
        if (res === 'hang') {
          await new Promise((r) => setTimeout(r, 9500));
          await route.abort().catch(() => {});
          return;
        }
        await route.fulfill({
          status: res.status ?? 200,
          contentType: 'application/json',
          body: JSON.stringify(res.body),
        });
        return;
      }
      await route.fulfill({
        status: ticketsStatus,
        contentType: 'application/json',
        body: ticketsStatus >= 400 ? JSON.stringify({ ok: false }) : JSON.stringify(ticketsPayload),
      });
      return;
    }
    await route.fulfill({ status: 404, body: 'not found' });
  });
  return counts;
}

async function assertViewportFit(page, label, checkWall = true) {
  const metrics = await page.evaluate((shouldCheckWall) => {
    const hEl = document.getElementById('result-heading');
    const bEl = document.getElementById('result-action-btn');
    const wEl = document.getElementById('result-wall');
    const hBox = hEl?.getBoundingClientRect();
    const bBox = bEl?.getBoundingClientRect();
    const wBox = wEl?.getBoundingClientRect();
    const colCount = wEl?.querySelectorAll('.wall-col').length ?? 0;
    const cardOverflow = Array.from(document.querySelectorAll('#result-wall .ticket-card')).some(
      (c) => c.scrollWidth > c.clientWidth + 2,
    );
    const untruncatedOverflow = Array.from(document.querySelectorAll('#result-wall .ticket-name')).some((n) => {
      if (n.scrollWidth <= n.clientWidth + 2) return false;
      const cs = getComputedStyle(n);
      return cs.textOverflow !== 'ellipsis' || cs.overflowX !== 'hidden';
    });
    return {
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      hBox: hBox ? { left: hBox.left, top: hBox.top, right: hBox.right, bottom: hBox.bottom } : null,
      bBox: bBox ? { left: bBox.left, top: bBox.top, right: bBox.right, bottom: bBox.bottom } : null,
      wBox: wBox ? { left: wBox.left, top: wBox.top, right: wBox.right, bottom: wBox.bottom } : null,
      colCount,
      cardOverflow: cardOverflow || untruncatedOverflow,
      wallClientH: wEl ? wEl.clientHeight : 0,
      wallClientW: wEl ? wEl.clientWidth : 0,
      wallScrollW: wEl ? wEl.scrollWidth : 0,
      shouldCheckWall,
    };
  }, checkWall);

  assert.ok(
    metrics.scrollH <= metrics.innerH,
    `${label}: document vertical scroll overflow (scrollH=${metrics.scrollH} > innerH=${metrics.innerH})`,
  );
  assert.ok(
    metrics.scrollW <= metrics.innerW,
    `${label}: document horizontal scroll overflow (scrollW=${metrics.scrollW} > innerW=${metrics.innerW})`,
  );

  for (const [name, box] of [
    ['heading', metrics.hBox],
    ['button', metrics.bBox],
    ...(checkWall ? [['wall', metrics.wBox]] : []),
  ]) {
    assert.ok(box, `${label}: missing ${name} bounding box`);
    assert.ok(box.top >= -1, `${label}: ${name} top clipped (${box.top})`);
    assert.ok(box.left >= -1, `${label}: ${name} left clipped (${box.left})`);
    assert.ok(
      box.bottom <= metrics.innerH + 1,
      `${label}: ${name} bottom clipped (${box.bottom} > ${metrics.innerH})`,
    );
    assert.ok(
      box.right <= metrics.innerW + 1,
      `${label}: ${name} right clipped (${box.right} > ${metrics.innerW})`,
    );
  }

  if (checkWall) {
    assert.ok(metrics.wallClientH > 0, `${label}: wall zero height`);
    assert.ok(metrics.wallScrollW <= metrics.wallClientW + 2, `${label}: wall horizontal overflow`);
    assert.ok(metrics.colCount >= 3 && metrics.colCount <= 6, `${label}: unexpected colCount ${metrics.colCount}`);
    assert.equal(metrics.cardOverflow, false, `${label}: ticket name overflowed without ellipsis`);
  }
}

async function runTests() {
  SCREENSHOT_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'rhsp-shots-'));
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rhsp-dist-'));
  await fs.mkdir(FINAL_SCREENSHOT_DIR, { recursive: true });
  const existingFiles = await fs.readdir(FINAL_SCREENSHOT_DIR);
  await Promise.all(
    existingFiles
      .filter((f) => f.startsWith('result-') && f.endsWith('.png'))
      .map((f) => fs.unlink(path.join(FINAL_SCREENSHOT_DIR, f))),
  );

  const port = await getFreePort();
  const { server, targetUrl } = await startStaticServer(port, outDir);
  const browser = await launchBrowser();

  const consoleErrors = [];
  const savedScreenshots = [];

  try {
    // 1. Unit tests: columnCount(390/1024/1920/3840) and diffNames(added, removed, duplicates)
    {
      assert.equal(columnCount(390), 3, `Expected 3 columns at 390px, got ${columnCount(390)}`);
      const c1024 = columnCount(1024);
      assert.ok(c1024 >= 4 && c1024 <= 5, `Expected 4-5 columns at 1024px, got ${c1024}`);
      assert.equal(columnCount(1920), 6, `Expected 6 columns at 1920px, got ${columnCount(1920)}`);
      assert.equal(columnCount(3840), 6, `Expected 6 columns at 3840px, got ${columnCount(3840)}`);
      assert.deepEqual(diffNames(['A', 'B'], ['A', 'B', 'C']), ['C']);
      assert.deepEqual(diffNames(['A', 'B', 'C'], ['A', 'C']), []);
      assert.deepEqual(diffNames(['A', 'B'], ['A', 'A', 'B', 'B']), ['A', 'B']);
      assert.deepEqual(diffNames(['Rahul S.', 'Priya M.'], ['Priya M.', 'Rahul S.', 'Kiran P.']), ['Kiran P.']);

      console.log('✓ Unit tests (columnCount + diffNames) passed');
    }

    // 2. 0 entries -> friendly empty state, Start disabled
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[empty-state] ${msg.text()}`);
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 0, winners: [], warning: '' },
        ticketsPayload: { ok: true, entries: 0, names: [] },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      const emptyVisible = await page.locator('#result-wall .wall-empty-state').isVisible();
      assert.equal(emptyVisible, true, 'Friendly empty state must be visible for 0 entries');
      assert.equal(await page.locator('#result-action-btn').isDisabled(), true, 'Start must be disabled for 0 entries');
      assert.ok((await page.locator('#result-subline').innerText()).includes('0 entries'));

      console.log('✓ 0 entries empty state test passed');
      await context.close();
    }

    // 3. 1-3 entries (2 mock names) fills all columns + very long/duplicate names auto-fit with no overflow
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[few-and-long] ${msg.text()}`);
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 2, winners: [], warning: '' },
        ticketsPayload: { ok: true, entries: 2, names: ['Rahul S.', 'Priya M.'] },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      const fillMetrics = await page.evaluate(() => {
        const wall = document.getElementById('result-wall');
        const cols = Array.from(wall?.querySelectorAll('.wall-col') ?? []);
        const tracks = Array.from(wall?.querySelectorAll('.wall-track') ?? []);
        return {
          colCount: cols.length,
          minCardsPerCol: Math.min(...cols.map((c) => c.querySelectorAll('.ticket-card').length)),
          minTrackRatio: Math.min(...tracks.map((t) => t.scrollHeight / Math.max(1, wall?.clientHeight ?? 1))),
        };
      });
      assert.ok(fillMetrics.colCount >= 3, 'Expected >= 3 columns even with 2 names');
      assert.ok(fillMetrics.minCardsPerCol >= 8, `Expected repeated tickets filling each column, got ${fillMetrics.minCardsPerCol}`);
      assert.ok(fillMetrics.minTrackRatio >= 3.5, `Expected 2x stage height duplicated (>= 4x), got ${fillMetrics.minTrackRatio}`);

      // Test duplicate + very long name overflow protection
      const longContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const longPage = await longContext.newPage();
      longPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[long-names] ${msg.text()}`);
      });
      await setupRoutes(longPage, {
        winnersPayload: { ok: true, entries: 4, winners: [], warning: '' },
        ticketsPayload: {
          ok: true,
          entries: 4,
          names: [
            'Rahul S.',
            'Rahul S.',
            'Venkatanarasimharajuvaripeta Subramanian K.',
            'Alexanderthegreatofmacedoniawithverylongname',
          ],
        },
      });
      await longPage.goto(targetUrl, { waitUntil: 'networkidle' });
      await longPage.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });
      await longPage.waitForTimeout(100);
      await assertViewportFit(longPage, 'Long & duplicate names 1280x720', true);
      await longContext.close();

      console.log('✓ 2-name column fill + long/duplicate names no-overflow tests passed');
      await context.close();
    }

    // 4. Live polling: adds new ticket without rebuilding wall; failed poll keeps old tickets
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      await page.clock.install();
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('status of 500')) {
          consoleErrors.push(`[polling] ${msg.text()}`);
        }
      });

      const baseNames = makeMockNames(6);
      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 6, winners: THREE_WINNERS, warning: '' },
        dynamicTicketsFn: (callIdx) => {
          if (callIdx === 1) {
            return { status: 200, body: { ok: true, entries: 6, names: baseNames } };
          }
          if (callIdx === 2) {
            return { status: 200, body: { ok: true, entries: 7, names: [...baseNames, 'Zoya K.'] } };
          }
          return { status: 500, body: { ok: false } };
        },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      // Tag an existing card element to prove wall is NOT rebuilt when polling adds Zoya K.
      await page.evaluate(() => {
        const firstCard = document.querySelector('#result-wall .ticket-card');
        if (firstCard) firstCard.__pollPersistTag = 'kept';
      });

      // Advance 15.5s to trigger poll #2
      await page.clock.fastForward(15500);
      await page.waitForFunction(() => document.getElementById('result-wall')?.innerText.includes('Zoya K.'), {
        timeout: 5000,
      });

      const afterAdd = await page.evaluate(() => ({
        firstKept: document.querySelector('#result-wall .ticket-card')?.__pollPersistTag === 'kept',
        subline: document.getElementById('result-subline')?.textContent ?? '',
        hasZoya: document.getElementById('result-wall')?.innerText.includes('Zoya K.') ?? false,
      }));
      assert.equal(afterAdd.firstKept, true, 'Polling should insert new ticket WITHOUT rebuilding the wall');
      assert.equal(afterAdd.hasZoya, true, 'New polled ticket "Zoya K." should appear');

      // Advance 15.5s to trigger poll #3 (returns 500 error)
      await page.clock.fastForward(15500);
      await page.waitForTimeout(100);

      const afterFail = await page.evaluate(() => ({
        firstKept: document.querySelector('#result-wall .ticket-card')?.__pollPersistTag === 'kept',
        hasZoya: document.getElementById('result-wall')?.innerText.includes('Zoya K.') ?? false,
        errorVisible: !(document.getElementById('result-error-banner')?.hidden ?? true),
      }));
      assert.equal(afterFail.firstKept, true, 'Failed poll must keep existing wall');
      assert.equal(afterFail.hasZoya, true, 'Failed poll must keep previously polled tickets');
      assert.equal(afterFail.errorVisible, false, 'Failed poll must NOT show error UI');

      console.log('✓ Live polling (incremental insert + failed poll preservation) passed');
      await context.close();
    }

    // 5. Core functional draw test: collect -> double-click guard -> 3rd -> resize mid-anim -> 2nd -> 1st -> confetti removed -> Replay (cached)
    {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[main-flow] ${msg.text()}`);
      });
      page.on('pageerror', (err) => consoleErrors.push(`[main-flow pageerror] ${err.message}`));

      const mockNames = makeMockNames(36);
      const callCounts = await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 84, winners: THREE_WINNERS, warning: '' },
        ticketsPayload: { ok: true, entries: 84, names: mockNames },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      const wallTexts = await page.locator('#result-wall .ticket-card').allTextContents();
      for (const name of mockNames) {
        assert.ok(wallTexts.some((t) => t.includes(name)), `Expected wall to display "${name}"`);
      }

      // Full winner names and masked mobiles must NOT exist in DOM before reveal
      let bodyText = await page.locator('body').innerText();
      for (const w of THREE_WINNERS) {
        assert.ok(!bodyText.includes(w.name), `Winner ${w.name} leaked in DOM before reveal`);
        assert.ok(!bodyText.includes(w.mobile), `Winner mobile ${w.mobile} leaked in DOM before reveal`);
      }

      // Click Start twice rapidly (double-click guard)
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Start the Lucky Draw');
      await page.click('#result-action-btn');
      await page.click('#result-action-btn', { force: true });
      const busyAfterStart = await page.locator('#result-action-btn').isDisabled();
      assert.equal(busyAfterStart, true, 'Button must be disabled/ignored while collecting');

      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 10000 });
      assert.equal(await page.locator('#result-wall').isHidden(), true, 'Wall must be hidden after Start');
      assert.equal(await page.locator('#result-box-stage').isVisible(), true, 'Glass box must be visible after Start');
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Reveal 3rd place');
      assert.ok((await page.locator('#result-subline').innerText()).includes('In the box: 84'));

      bodyText = await page.locator('body').innerText();
      for (const w of THREE_WINNERS) {
        assert.ok(!bodyText.includes(w.name), `Winner ${w.name} leaked in ready state`);
        assert.ok(!bodyText.includes(w.mobile), `Winner mobile ${w.mobile} leaked in ready state`);
      }

      // Reveal 3rd place + resize mid-animation to verify no stuck phase & refit
      await page.click('#result-action-btn');
      await page.waitForTimeout(400);
      await page.setViewportSize({ width: 1024, height: 768 });

      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 25000 });
      assert.equal((await page.locator('#result-winner-name').innerText()).trim(), THREE_WINNERS[2].name);
      assert.equal((await page.locator('#result-winner-mobile').innerText()).trim(), THREE_WINNERS[2].mobile);

      bodyText = await page.locator('body').innerText();
      assert.ok(!bodyText.includes(THREE_WINNERS[1].name), '2nd place leaked before its reveal');
      assert.ok(!bodyText.includes(THREE_WINNERS[0].name), '1st place leaked before its reveal');

      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 25000 });
      await assertViewportFit(page, 'Post-resize 1024x768 after 3rd place', false);
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Reveal 2nd place');
      const podiumAfter3 = await page.locator('#result-podium-strip .podium-mini-card').allTextContents();
      assert.equal(podiumAfter3.length, 1);
      assert.ok(podiumAfter3[0].includes(THREE_WINNERS[2].name));

      // Reveal 2nd place via Space key
      await page.keyboard.press('Space');
      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 25000 });
      assert.equal((await page.locator('#result-winner-name').innerText()).trim(), THREE_WINNERS[1].name);
      assert.equal((await page.locator('#result-winner-mobile').innerText()).trim(), THREE_WINNERS[1].mobile);

      bodyText = await page.locator('body').innerText();
      assert.ok(!bodyText.includes(THREE_WINNERS[0].name), '1st place leaked before its reveal');

      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 25000 });
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Reveal the winner');

      // Reveal 1st place via Enter key
      await page.keyboard.press('Enter');
      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 25000 });
      assert.equal((await page.locator('#result-winner-name').innerText()).trim(), THREE_WINNERS[0].name);
      assert.equal((await page.locator('#result-winner-mobile').innerText()).trim(), THREE_WINNERS[0].mobile);

      // Confetti canvas appears for 1st place
      assert.equal(await page.locator('#result-confetti-canvas').count(), 1, 'Confetti canvas expected on 1st place');

      await page.waitForSelector('#main-content[data-phase="podium"]', { timeout: 25000 });
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Replay');
      const podiumFinal = await page.locator('#result-podium-strip .podium-mini-card').allTextContents();
      assert.equal(podiumFinal.length, 3);

      // Verify confetti canvas stops and is removed after 4 s
      await page.waitForTimeout(1600);
      assert.equal(await page.locator('#result-confetti-canvas').count(), 0, 'Confetti canvas must be removed after 4 s');

      // Replay resets to wall without refetching cached winners/tickets
      const beforeReplayWinners = callCounts.winners;
      const beforeReplayTickets = callCounts.tickets;
      await page.click('#result-action-btn');
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 8000 });
      assert.equal((await page.locator('#result-action-label').innerText()).trim(), 'Start the Lucky Draw');
      assert.equal(await page.locator('#result-podium-strip .podium-mini-card').count(), 0);
      assert.equal(callCounts.winners, beforeReplayWinners, 'Replay should not refetch cached winners');
      assert.equal(callCounts.tickets, beforeReplayTickets, 'Replay should not refetch cached tickets');

      bodyText = await page.locator('body').innerText();
      for (const w of THREE_WINNERS) {
        assert.ok(!bodyText.includes(w.name), `Winner ${w.name} still in DOM after Replay`);
      }

      console.log('✓ Main draw flow (collect -> double-click -> 3rd -> resize -> 2nd -> 1st -> confetti -> Replay) passed');
      await context.close();
    }

    // 5b. Juggle isolation, layering, pick origin inside box (3rd, 2nd, 1st) + 1920x1080 screenshots
    {
      const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[juggle-pick] ${msg.text()}`);
      });
      page.on('pageerror', (err) => consoleErrors.push(`[juggle-pick pageerror] ${err.message}`));
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame() && frame.url() !== 'about:blank') {
          // track unexpected reloads
        }
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 60, winners: THREE_WINNERS, warning: '' },
        ticketsPayload: { ok: true, entries: 60, names: makeMockNames(60) },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });
      await page.click('#result-action-btn');
      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 10000 });

      // Idle box before clicking Reveal: zero stray tickets, only settled pile
      const idleCardCount = await page.locator('.ticket-card').count();
      assert.equal(idleCardCount, 0, `Idle box must have 0 stray .ticket-card elements, found ${idleCardCount}`);
      const idleShot = 'result-1920x1080-idle-box.png';
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, idleShot) });
      savedScreenshots.push(idleShot);

      for (const [idx, expectedWinner] of [
        [0, THREE_WINNERS[2]],
        [1, THREE_WINNERS[1]],
        [2, THREE_WINNERS[0]],
      ]) {
        // Install MutationObserver to capture winner ticket initial rect at exact moment of Pick creation
        await page.evaluate(() => {
          window.__pickObservation = null;
          if (window.__pickObs) window.__pickObs.disconnect();
          const stageArea = document.getElementById('result-stage-area');
          const boxWrap = document.getElementById('result-box-wrap');
          const obs = new MutationObserver(() => {
            const wt = document.querySelector('[data-winner-ticket]');
            if (wt && !window.__pickObservation && boxWrap) {
              const wr = wt.getBoundingClientRect();
              const br = boxWrap.getBoundingClientRect();
              const cx = wr.left + wr.width / 2;
              const cy = wr.top + wr.height / 2;
              window.__pickObservation = {
                cx,
                cy,
                boxLeft: br.left,
                boxRight: br.right,
                boxTop: br.top,
                boxBottom: br.bottom,
                inside: cx >= br.left && cx <= br.right && cy >= br.top && cy <= br.bottom,
              };
            }
          });
          if (stageArea) obs.observe(stageArea, { childList: true, subtree: true });
          window.__pickObs = obs;
        });

        const clickStart = Date.now();
        await page.click('#result-action-btn');

        for (const targetMs of [300, 900, 1500]) {
          const wait = Math.max(0, targetMs - (Date.now() - clickStart));
          if (wait > 0) await page.waitForTimeout(wait);

          const sample = await page.evaluate(() => {
            const winnerEl = document.querySelector('[data-winner-ticket]');
            const cards = Array.from(document.querySelectorAll('.ticket-card'));
            const boxEl = document.getElementById('result-box-wrap');
            const boxRect = boxEl?.getBoundingClientRect();
            const nonFlyersOutside = cards.filter((c) => {
              if (c.classList.contains('flyer-ticket')) return false;
              if (!boxRect) return true;
              const r = c.getBoundingClientRect();
              const cx = r.left + r.width / 2;
              const cy = r.top + r.height / 2;
              return cx < boxRect.left || cx > boxRect.right || cy < boxRect.top || cy > boxRect.bottom;
            });
            const flyerSizes = cards
              .filter((c) => c.classList.contains('flyer-ticket'))
              .map((c) => `${c.offsetWidth}x${c.offsetHeight}`);
            return {
              hasWinnerTicket: Boolean(winnerEl),
              nonFlyerCount: cards.filter((c) => !c.classList.contains('flyer-ticket')).length,
              nonFlyersOutsideCount: nonFlyersOutside.length,
              uniqueFlyerSizes: Array.from(new Set(flyerSizes)),
            };
          });

          assert.equal(
            sample.hasWinnerTicket,
            false,
            `Reveal #${idx + 1} at ${targetMs}ms: [data-winner-ticket] must NOT exist during juggle`,
          );
          assert.equal(
            sample.nonFlyerCount,
            0,
            `Reveal #${idx + 1} at ${targetMs}ms: only identical flyer tickets may exist during juggle`,
          );
          assert.equal(
            sample.nonFlyersOutsideCount,
            0,
            `Reveal #${idx + 1} at ${targetMs}ms: found non-flyer ticket outside box`,
          );
          assert.ok(
            sample.uniqueFlyerSizes.length <= 1,
            `Reveal #${idx + 1} at ${targetMs}ms: flyers must be identical size, got ${sample.uniqueFlyerSizes.join(', ')}`,
          );

          if (idx === 0) {
            const shotName = `result-1920x1080-reveal-${targetMs}ms.png`;
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, shotName) });
            savedScreenshots.push(shotName);
          }
        }

        // Wait for flip & verify winner ticket started inside box rect at pick start
        await page.waitForSelector('#result-flip-stage:not([hidden]) .result-flip-card.is-flipped', { timeout: 12000 });
        assert.equal((await page.locator('#result-winner-name').innerText()).trim(), expectedWinner.name);

        const pickObs = await page.evaluate(() => window.__pickObservation);
        assert.ok(pickObs, `Reveal #${idx + 1}: MutationObserver did not observe [data-winner-ticket] at pick start`);
        assert.equal(
          pickObs.inside,
          true,
          `Reveal #${idx + 1}: winner ticket initial centre (${pickObs.cx.toFixed(1)}, ${pickObs.cy.toFixed(1)}) must be inside box rect [${pickObs.boxLeft.toFixed(1)}..${pickObs.boxRight.toFixed(1)}, ${pickObs.boxTop.toFixed(1)}..${pickObs.boxBottom.toFixed(1)}]`,
        );

        if (idx === 0) {
          await page.waitForTimeout(550);
          const cardShot = 'result-1920x1080-winner-card.png';
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, cardShot) });
          savedScreenshots.push(cardShot);
        }

        await page.waitForSelector(
          idx === 2 ? '#main-content[data-phase="podium"]' : '#main-content[data-phase="ready"]',
          { timeout: 15000 },
        ).catch(async (err) => {
          const diag = await page.evaluate(() => ({
            phase: document.getElementById('main-content')?.getAttribute('data-phase'),
            btnDisabled: document.getElementById('result-action-btn')?.hasAttribute('disabled'),
            btnText: document.getElementById('result-action-label')?.textContent,
            flipHidden: document.getElementById('result-flip-stage')?.hidden,
          }));
          throw new Error(`${err.message} | diag=${JSON.stringify(diag)}`);
        });
      }

      console.log('✓ Juggle isolation + pick-inside-box tests (3rd, 2nd, 1st) + 1920x1080 reveal screenshots passed');
      await context.close();
    }

    // 6. Fewer than 3 winners keeps button disabled and names missing rank
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[incomplete] ${msg.text()}`);
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 50, winners: THREE_WINNERS.slice(0, 2), warning: '' },
        ticketsPayload: { ok: true, entries: 50, names: makeMockNames(12) },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      assert.equal(await page.locator('#result-action-btn').isDisabled(), true);
      assert.equal(await page.locator('#result-incomplete-banner').isVisible(), true);
      const bannerText = await page.locator('#result-incomplete-text').innerText();
      assert.ok(bannerText.includes('3rd'), `Expected missing rank "3rd" in banner, got: ${bannerText}`);

      console.log('✓ Incomplete winners test (< 3 winners) passed');
      await context.close();
    }

    // 7. Tickets fetch failure fallback (blank brand tickets, count from entries)
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('status of 500')) {
          consoleErrors.push(`[tickets-fail] ${msg.text()}`);
        }
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 42, winners: THREE_WINNERS, warning: '' },
        ticketsPayload: null,
        ticketsStatus: 500,
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      assert.ok((await page.locator('#result-subline').innerText()).includes('42 entries'));
      const wallTicketCount = await page.locator('#result-wall .ticket-card').count();
      assert.ok(wallTicketCount > 0, 'Expected blank fallback tickets on wall when tickets fetch fails');
      assert.equal(await page.locator('#result-action-btn').isDisabled(), false);

      await page.click('#result-action-btn');
      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 10000 });
      await page.click('#result-action-btn');
      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 10000 });
      assert.equal((await page.locator('#result-winner-name').innerText()).trim(), THREE_WINNERS[2].name);

      console.log('✓ Tickets fetch failure fallback test passed');
      await context.close();
    }

    // 8. Reduced motion fallback: static wall, instant wall->box, 300 ms fade reveal, no confetti
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[reduced-motion] ${msg.text()}`);
      });

      await setupRoutes(page, {
        winnersPayload: { ok: true, entries: 15, winners: THREE_WINNERS, warning: '' },
        ticketsPayload: { ok: true, entries: 15, names: makeMockNames(15) },
      });

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });

      const animName = await page.evaluate(() => {
        const track = document.querySelector('#result-wall .wall-track');
        return track ? getComputedStyle(track).animationName : '';
      });
      assert.equal(animName, 'none', 'Wall track animation must be none under prefers-reduced-motion');

      await page.click('#result-action-btn');
      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 1500 });
      await page.click('#result-action-btn');
      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 1500 });
      assert.equal((await page.locator('#result-winner-name').innerText()).trim(), THREE_WINNERS[2].name);

      // Finish 2nd and 1st -> verify no confetti canvas created
      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 8000 });
      await page.click('#result-action-btn');
      await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 8000 });
      await page.click('#result-action-btn');
      await page.waitForSelector('#result-flip-stage:not([hidden]) #result-winner-name', { timeout: 8000 });
      assert.equal(await page.locator('#result-confetti-canvas').count(), 0, 'No confetti under reduced motion');

      console.log('✓ Reduced motion fallback test passed');
      await context.close();
    }

    // 9. No-scroll & viewport-fit matrix across 5 sizes x 3 ticket counts (8, 60, 120)
    {
      const viewports = [
        { width: 1920, height: 1080 },
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
        { width: 3840, height: 2160 },
        { width: 390, height: 844 },
      ];
      const ticketCounts = [8, 60, 120];

      for (const vp of viewports) {
        for (const count of ticketCounts) {
          const context = await browser.newContext({ viewport: vp });
          const page = await context.newPage();
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              consoleErrors.push(`[fit-${vp.width}x${vp.height}-${count}] ${msg.text()}`);
            }
          });

          await setupRoutes(page, {
            winnersPayload: { ok: true, entries: count, winners: THREE_WINNERS, warning: '' },
            ticketsPayload: { ok: true, entries: count, names: makeMockNames(count) },
          });

          await page.goto(targetUrl, { waitUntil: 'networkidle' });
          await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });
          await page.waitForTimeout(150);

          await assertViewportFit(page, `${vp.width}x${vp.height} (${count} tickets)`, true);
          await context.close();
        }
      }
      console.log('✓ No-scroll viewport-fit matrix (5 sizes x 3 ticket counts = 15 cases) passed');
    }

    // 10. Screenshots to scratch-screenshots/ at 1920x1080 and 390x844 (8 & 120 names) + dark theme pair
    {
      const screenshotJobs = [
        { vp: { width: 1920, height: 1080 }, count: 8, dark: false },
        { vp: { width: 1920, height: 1080 }, count: 120, dark: false },
        { vp: { width: 390, height: 844 }, count: 8, dark: false },
        { vp: { width: 390, height: 844 }, count: 120, dark: false },
        { vp: { width: 1920, height: 1080 }, count: 60, dark: true },
      ];

      for (const job of screenshotJobs) {
        const tag = `${job.dark ? 'dark-' : ''}${job.vp.width}x${job.vp.height}-${job.count}t`;
        const context = await browser.newContext({ viewport: job.vp });
        const page = await context.newPage();
        page.on('console', (msg) => {
          if (msg.type() === 'error') consoleErrors.push(`[shot-${tag}] ${msg.text()}`);
        });

        await setupRoutes(page, {
          winnersPayload: { ok: true, entries: job.count, winners: THREE_WINNERS, warning: '' },
          ticketsPayload: { ok: true, entries: job.count, names: makeMockNames(job.count) },
        });

        await page.goto(targetUrl, { waitUntil: 'networkidle' });
        await page.waitForSelector('#main-content[data-phase="wall"]', { timeout: 10000 });
        await page.waitForTimeout(350);

        if (job.dark) {
          await page.click('#theme-toggle');
          await page.waitForTimeout(150);
          const wallShot = `result-${tag}-wall.png`;
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, wallShot) });
          savedScreenshots.push(wallShot);

          await page.click('#result-action-btn');
          await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 12000 });
          for (let i = 0; i < 3; i++) {
            await page.waitForSelector('#result-action-btn:not([disabled])', { timeout: 20000 });
            await page.click('#result-action-btn');
            await page.waitForSelector(
              i === 2 ? '#main-content[data-phase="podium"]' : '#main-content[data-phase="ready"]',
              { timeout: 20000 },
            );
          }
          const podiumShot = `result-${tag}-final-podium.png`;
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, podiumShot) });
          savedScreenshots.push(podiumShot);
          await context.close();
          continue;
        }

        const wallShot = `result-${tag}-wall.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, wallShot) });
        savedScreenshots.push(wallShot);

        // Mid-gather
        await page.click('#result-action-btn');
        await page.waitForTimeout(550);
        const gatherShot = `result-${tag}-mid-gather.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, gatherShot) });
        savedScreenshots.push(gatherShot);

        // Box ready
        await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 25000 });
        const readyShot = `result-${tag}-box-ready.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, readyShot) });
        savedScreenshots.push(readyShot);

        // Winner card (3rd place)
        await page.click('#result-action-btn');
        await page.waitForSelector('#result-flip-stage:not([hidden]) .result-flip-card.is-flipped', { timeout: 25000 });
        await page.waitForTimeout(550);
        const cardShot = `result-${tag}-winner-card-3rd.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, cardShot) });
        savedScreenshots.push(cardShot);

        // Mid-juggle (on 2nd place so screenshot encoding never races 3rd flip)
        await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 25000 });
        await page.click('#result-action-btn');
        await page.waitForTimeout(950);
        const juggleShot = `result-${tag}-mid-juggle.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, juggleShot) });
        savedScreenshots.push(juggleShot);

        // Finish 2nd and 1st reveals -> final podium
        await page.waitForSelector('#main-content[data-phase="ready"]', { timeout: 25000 });
        await page.click('#result-action-btn');
        await page.waitForSelector('#main-content[data-phase="podium"]', { timeout: 25000 });
        await page.waitForTimeout(300);
        const podiumShot = `result-${tag}-final-podium.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, podiumShot) });
        savedScreenshots.push(podiumShot);

        await context.close();
      }

      console.log(`✓ Saved ${savedScreenshots.length} screenshots in scratch-screenshots/`);
    }

    assert.equal(consoleErrors.length, 0, `Unexpected console errors:\n${consoleErrors.join('\n')}`);
    console.log('ALL WINNERS REVEAL TESTS PASSED WITH 0 CONSOLE ERRORS.');
  } finally {
    await browser.close();
    server.close();
    for (const fileName of savedScreenshots) {
      await fs.copyFile(path.join(SCREENSHOT_DIR, fileName), path.join(FINAL_SCREENSHOT_DIR, fileName)).catch(() => {});
    }
    await fs.rm(SCREENSHOT_DIR, { recursive: true, force: true }).catch(() => {});
    await fs.rm(outDir, { recursive: true, force: true }).catch(() => {});
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
