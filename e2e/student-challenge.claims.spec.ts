import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { boot, NARROW, scan } from './gate';
import { assertThisLab } from './identity';

async function openChallenge(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Challenge', exact: true }).click();
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(page.locator('#challenge .challenge-title-row h2')).toHaveText('Challenge');
}

async function select(page: Page, id: string): Promise<void> {
  await page.locator('#student-exercise').selectOption(id);
}

async function loadWorked(page: Page): Promise<void> {
  const disclosure = page.locator('#student-worked');
  if ((await disclosure.getAttribute('open')) === null) await disclosure.locator('summary').click();
  await page.locator('#student-load-worked').click();
}

async function runBatch(page: Page, trials: number): Promise<number> {
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

const ADV = 'def adversary(oracle) -> int:\n';
// Exact best success (the Helstrom value) per exercise, derived from the closed forms in docs/brief.md.
const BEST: Record<string, number> = { 'pure-pair': 0.853553390593274, 'mixed-pair': 0.75, 'tilted-prior': 0.895284707521047, 'prior-wins': 0.9, identical: 0.5 };
const SIMPLE = `${ADV}    return 0 if oracle.measure([0, 0, 1]) == 1 else 1\n`;
const within = (wins: number, n: number, p: number): boolean => Math.abs(wins / n - p) <= 4.5 * Math.sqrt((p * (1 - p)) / n) + 1e-12;

test.describe('advantage-lens Challenge', () => {
  test.setTimeout(600_000);

  test('the worked Python program meets the Helstrom value on every exercise, the interval is Wilson, and the export records the game', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page, 'dark');
    await openChallenge(page);
    for (const [id, best] of Object.entries(BEST)) {
      await select(page, id);
      await loadWorked(page);
      await expect(page.locator('#student-reference-values')).toContainText(`Success ${(100 * best).toFixed(best === 0.853553390593274 || best === 0.895284707521047 ? 2 : 0)}%`);
      const wins = await runBatch(page, 400);
      expect(within(wins, 400, best), `${id}: ${wins}/400 against ${best}`).toBe(true);
      // The page's interval is the Wilson interval for the signed advantage 2p − 1, recomputed here.
      const z = 1.959963984540054;
      const p = wins / 400;
      const d = 1 + (z * z) / 400;
      const c = p + (z * z) / 800;
      const r = z * Math.sqrt((p * (1 - p)) / 400 + (z * z) / (4 * 400 * 400));
      const interval = page.locator('#student-interval');
      expect(Number(await interval.getAttribute('data-low'))).toBeCloseTo(2 * Math.max(0, (c - r) / d) - 1, 9);
      expect(Number(await interval.getAttribute('data-high'))).toBeCloseTo(2 * Math.min(1, (c + r) / d) - 1, 9);
      // The per-world counts add up to the batch.
      const cells = await Promise.all(['0-guess0', '0-guess1', '1-guess0', '1-guess1'].map(async (k) => Number(await page.locator(`#student-bit${k}`).textContent())));
      expect(cells.reduce((a, b) => a + b, 0)).toBe(400);
      expect(cells[0] + cells[3]).toBe(wins);
    }
    const download = page.waitForEvent('download');
    await page.locator('#student-export').click();
    const path = await (await download).path();
    if (!path) throw new Error('Export did not create a local download.');
    const report = JSON.parse(await readFile(path, 'utf8'));
    expect(report.counts).toMatchObject({ completed: 400, errors: 0 });
    expect(report.lastGame.record).toMatchObject({ construction: 'identical' });
    expect(errors).toEqual([]);
  });

  test('invalid calls and answers abort the batch without scoring a guess', async ({ page }) => {
    await boot(page, 'dark');
    await openChallenge(page);
    for (const code of [
      `${ADV}    try:\n        oracle.measure([0, 0, 0])\n    except Exception:\n        pass\n    return 0\n`,
      `${ADV}    oracle.measure([0, 0])\n    return 0\n`,
      `${ADV}    oracle.measure([0, 0, float("nan")])\n    return 0\n`,
      `${ADV}    oracle.measure([0, 0, 1])\n    oracle.measure([0, 0, 1])\n    return 0\n`,
      `${ADV}    oracle.setup(1)\n    return 0\n`,
      `${ADV}    for i in range(5):\n        oracle.setup()\n    return 0\n`,
      `${ADV}    oracle.setup()\n    return 2\n`,
      `${ADV}    oracle.setup()\n    return "0"\n`,
    ]) {
      await page.locator('#student-code').fill(code);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 120_000 });
      await expect(page.locator('#student-completed')).toHaveText('0');
      await expect(page.locator('#student-errors')).toHaveText('1');
      await expect(page.locator('#student-export')).toBeDisabled();
    }
  });

  for (const theme of ['dark', 'light'] as const) {
    for (const viewport of [{ width: 1280, height: 900 }, NARROW]) {
      test(`Challenge states pass the accessibility gate in ${theme} at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await boot(page, 'dark');
        if (theme === 'light') await page.locator('html').evaluate((node) => node.setAttribute('data-theme', 'light'));
        await openChallenge(page);
        const label = await page.locator('#student-code-label').boundingBox();
        const reset = await page.locator('#student-reset').boundingBox();
        if (!label || !reset) throw new Error('code label or reset button not rendered.');
        expect(label.width).toBeGreaterThan(150);
        const overlap = label.x < reset.x + reset.width && reset.x < label.x + label.width
          && label.y < reset.y + reset.height && reset.y < label.y + label.height;
        expect(overlap, 'Restore starter overlaps the code label').toBe(false);
        await scan(page, `Challenge ready, ${theme}`);
        await loadWorked(page);
        await page.locator('#student-step').click();
        await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 120_000 });
        await scan(page, `worked attack, one committed game, ${theme}`);
        await page.locator('#student-code').fill(`${ADV}    oracle.measure([0, 0, 0])\n    return 0\n`);
        await page.locator('#student-run').click();
        await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 120_000 });
        await scan(page, `oracle error, ${theme}`);
      });
    }
  }
});

test('Challenge has the standard identity, order, Python entry point, redirects and lazy assets', async ({ page }) => {
  const runtimeRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/pyodide/') || request.url().includes('/runtime-')) runtimeRequests.push(request.url());
  });
  await boot(page, 'dark');
  await openChallenge(page);
  await expect(page.locator('#challenge .challenge-kind')).toHaveText('Distinguish');
  await expect(page.locator('#challenge .challenge-level')).toHaveText('Advanced');
  await expect(page.locator('#challenge')).toHaveAttribute('data-language', 'python');
  await expect(page.locator('input[name="student-language"]')).toHaveCount(0);
  await expect(page.locator('#student-code')).toHaveValue(/def adversary\(oracle\) -> int:/);
  await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'advantage-lens-python-kit.zip');
  await expect(page.locator('.challenge-callout a')).toHaveAttribute('href', '#challenge');
  expect(await page.locator('.challenge-callout').evaluate((node) => node.previousElementSibling?.classList.contains('cl-hero'))).toBe(true);
  await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
  await expect(page.locator('#challenge')).toHaveAttribute('data-pyodide-version', '314.0.8');
  expect(await page.locator('[data-challenge-part]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.challengePart))).toEqual(
    ['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit'],
  );
  // The strip shows each tab's number; the number is aria-hidden, so the tab is still named "Challenge".
  await expect(page.locator('.tab-btn').last()).toHaveText('06 Challenge');
  await expect(page.locator('.tab-btn').last()).toHaveAccessibleName('Challenge');
  expect(runtimeRequests).toEqual([]);

  for (const target of ['#challenge', '#attack-challenge', '#student-adversary']) {
    await page.goto('about:blank');
    await assertThisLab(page, `./${target}`);
    await expect(page.locator('#challenge')).toBeVisible();
    await expect(page.locator('#tab-challenge')).toHaveAttribute('aria-selected', 'true');
    expect(new URL(page.url()).hash).toBe('#challenge');
  }
  const kit = await page.request.get('./advantage-lens-python-kit.zip');
  expect(kit.status()).toBe(200);
});

test('the quick reference and the cards describe this game, and the fixed z axis never beats the ceiling', async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page, 'dark');
  await openChallenge(page);
  const reference = page.locator('#student-python-reference');
  await expect(reference).toContainText('def adversary(oracle) -> int');
  await expect(reference).toContainText('oracle.measure(axis)');
  await expect(reference).not.toContainText('oracle.encrypt');
  await expect(reference.locator('li[data-lab-reference]')).toHaveCount(3);
  await expect(page.locator('#student-python-helpers-help')).toContainText('This game deals in numbers, not bytes');
  for (const id of Object.keys(BEST)) {
    await select(page, id);
    const predict = page.locator('#student-card dt', { hasText: 'Predict before you run' }).locator('xpath=following-sibling::dd[1]');
    await expect(predict).toContainText('compute ½ + ½‖p0ρ0 − p1ρ1‖₁');
  }
  // The control measures along z: 0.75, 0.70, 0.875, 0.65, 0.5 — from the closed forms, never above the ceiling.
  const CONTROL: Record<string, number> = { 'pure-pair': 0.75, 'mixed-pair': 0.7, 'tilted-prior': 0.875, 'prior-wins': 0.65, identical: 0.5 };
  await page.locator('#student-code').fill(SIMPLE);
  for (const [id, p] of Object.entries(CONTROL)) {
    await select(page, id);
    const wins = await runBatch(page, 400);
    expect(within(wins, 400, p), `${id}: ${wins}/400 against ${p}`).toBe(true);
  }
  await expect(page.locator('#student-trace .student-query').first()).toContainText(/axis|measure/);
});

test('result lifecycle preserves no-op events, retires edits, reruns freshly and ignores an active duplicate', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, 'dark');
  await openChallenge(page);
  await page.locator('#student-code').fill(SIMPLE);
  await page.locator('#student-trials').fill('10');
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 120_000 });
  const first = await page.locator('#student-state').getAttribute('data-run-id');
  for (const id of ['student-code', 'student-trials', 'student-prediction']) await page.locator(`#${id}`).dispatchEvent('input');
  await page.locator('#student-exercise').dispatchEvent('change');
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete');
  await expect(page.locator('#student-state')).toHaveAttribute('data-run-id', first!);
  await page.locator('#student-trials').fill('11');
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'retired');
  await expect(page.locator('#student-state')).toContainText('Run again');
  await page.locator('#student-trials').fill('10');
  await page.locator('#student-run').click();
  await page.locator('#student-run').dispatchEvent('click');
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 120_000 });
  const second = await page.locator('#student-state').getAttribute('data-run-id');
  expect(second).not.toBe(first);
  await expect(page.locator('#student-batches-attempted')).toHaveText('2');
});

test('FAIL-CLOSED: Python exceptions and wrong return types name their cause', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, 'dark');
  await openChallenge(page);
  for (const [source, message] of [
    [`${ADV}    raise ValueError("student test failure")\n`, 'ValueError: student test failure'],
    [`${ADV}    oracle.measure([0, 0, 1], 5)\n    return 0\n`, 'measure takes one axis [x, y, z]: three finite numbers, not all zero.'],
  ]) {
    await page.locator('#student-code').fill(source!);
    await page.locator('#student-step').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 120_000 });
    await expect(page.locator('#student-state')).toContainText(message!);
    await expect(page.locator('#student-completed')).toHaveText('0');
  }
});

test('FAIL-CLOSED: Python timeout terminates its worker and a later run recovers', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, 'dark');
  await openChallenge(page);
  await page.locator('#student-code').fill(`${ADV}    while True:\n        pass\n`);
  await page.locator('#student-step').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 120_000 });
  await expect(page.locator('#student-state')).toContainText(/exceeded its \d+ ms time limit/);
  await page.locator('#student-code').fill(SIMPLE);
  await page.locator('#student-step').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 120_000 });
  await expect(page.locator('#student-completed')).toHaveText('1');
});

test('FAIL-CLOSED: Python runtime-load failure explains the kit fallback and retries', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route('**/pyodide/pyodide.asm.wasm', (route) => route.abort());
  await boot(page, 'dark');
  await openChallenge(page);
  await page.locator('#student-step').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 120_000 });
  await expect(page.locator('#student-state')).toContainText(/Python could not be loaded|Python could not start/);
  await expect(page.locator('#student-python-fallback a')).toHaveAttribute('href', 'advantage-lens-python-kit.zip');
  await page.unroute('**/pyodide/pyodide.asm.wasm');
  await page.locator('#student-step').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 120_000 });
});

test('shared links import source without executing it', async ({ page, context }) => {
  const source = 'def adversary(oracle) -> int:\n    raise RuntimeError("must not run during import")\n';
  await boot(page, 'dark');
  await openChallenge(page);
  await page.locator('#student-code').fill(source);
  await page.locator('#student-share').click();
  const shared = await page.locator('#student-share-link').inputValue();
  expect(shared).toContain('#share=');

  const imported = await context.newPage();
  const runtimeRequests: string[] = [];
  imported.on('request', (request) => {
    if (request.url().includes('/pyodide/') || request.url().includes('/runtime-')) runtimeRequests.push(request.url());
  });
  await imported.goto(shared);
  await expect(imported.locator('#student-code')).toHaveValue(source);
  await expect(imported.locator('#student-state')).toHaveAttribute('data-state', 'ready');
  expect(runtimeRequests).toEqual([]);
});

test('FAIL-CLOSED: oversized share code names the cap and creates no link', async ({ page }) => {
  await boot(page, 'dark');
  await openChallenge(page);
  await page.locator('#student-code').fill(`# ${'x'.repeat(9_000)}\n${ADV}    return 0\n`);
  await page.locator('#student-share').click();
  await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
  await expect(page.locator('#student-share-status')).toContainText('limit is 8,000');
  await expect(page.locator('#student-share-link')).toHaveValue('');
});
