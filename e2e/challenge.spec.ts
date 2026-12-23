import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const program = (path: string): string =>
  readFileSync(new URL(`../python/${path}`, import.meta.url), 'utf8');

/* ---------- This lab ---------- */

const LAB = {
  kind: 'Recover',
  level: 'Advanced',
  kit: 'shor-python-kit.zip',
  reading: '#further-reading',
  readingItems: 7,
  define: 'def recover(oracle) -> tuple[list[int], int]:',
  /** Programs that break a rule of the game, and words the error must contain. */
  misuse: [
    { body: 'return oracle.info("please")', says: /nothing between the parentheses/ },
    { body: 'return [oracle.info() for _ in range(9)][0]', says: /at most 8 calls/ },
    { body: 'return 7', says: /must return two things: return periods, p/ },
    { body: 'return oracle.info()["measurements"]', says: /must return two things: return periods, p/ },
    { body: 'return 3, [0] * 12', says: /must return two things: return periods, p/ },
    { body: 'return [0] * 11, 3', says: /exactly 12 entries, one for each measurement, but it has 11/ },
    // A measurement that reveals r lies above Q/r - 5, which is larger than N, so one entry is out of range.
    { body: 'return oracle.info()["measurements"], 3', says: /must be a whole number from 0 to N = \d+/ },
    { body: 'return [True] * 12, 3', says: /periods\[0\] must be a whole number from 0 to N/ },
    { body: 'return [0] * 12, "3"', says: /p must be a whole number: one factor of N/ },
  ],
};

/**
 * The control tries every d from 2 to N instead of the convergents of m/Q. It finds r without reading the
 * measurement and writes r for all 12. It wins a game only when all 12 reveal r: at most about 1 game in 4,000
 * (r = 2, 4, 8 or 16), 1 in 12,400 on average. The starter writes twelve zeros and can never win, because every
 * game has a measurement that reveals r.
 */
const EXERCISES = [
  {
    id: 'shor-read-measurements',
    starter: program('starters/read_measurements.py'),
    solution: program('solutions/read_measurements.py'),
    control: program('solutions/read_measurements.py').replace(
      'for _, d in convergents(m, Q):',
      'for d in range(2, N + 1):',
    ),
    controlSays: 'A period that the measurement does not reveal',
  },
];

test('the control changes only the loop over the convergents', () => {
  const { solution, control } = EXERCISES[0]!;
  expect(control).not.toBe(solution);
  expect(control.split('\n').filter((line, i) => line !== solution.split('\n')[i])).toEqual(['    for d in range(2, N + 1):']);
});

test('the quick reference names the return type of this exercise', async ({ page }) => {
  await page.goto('./#challenge');
  await page.locator('#student-python-reference summary').click();
  const reference = page.locator('#student-python-reference ul');
  await expect(reference).toContainText('recover(oracle) returns two things');
  await expect(reference).toContainText('return periods, p');
  await expect(reference).not.toContainText('serialized bytes');
  await expect(reference).not.toContainText('byte format on the card');
});

test('the callout and the badges are drawn in the lab’s own accent colour', async ({ page }) => {
  await page.goto('.');
  // The shared stylesheet uses --accent, which this lab does not define by itself. Without it these borders disappear.
  const accent = 'rgb(0, 212, 255)';
  await expect(page.locator('.challenge-callout a')).toHaveCSS('color', accent);
  await expect(page.locator('.challenge-callout')).toHaveCSS('border-left', `4px solid ${accent}`);
  for (const badge of ['.challenge-kind', '.challenge-level']) {
    await expect(page.locator(badge)).toHaveCSS('border-top-style', 'solid');
    await expect(page.locator(badge)).toHaveCSS('border-top-color', accent);
  }
});

test('the panel says openly that a shortcut for small numbers exists', async ({ page }) => {
  await page.goto('./#challenge');
  await expect(page.locator('#challenge')).toContainText('There is a shortcut for small numbers.');
  await expect(page.locator('#challenge')).toContainText('It is no help against a large N');
});

/** The solution, printing how many measurements revealed r and which r. */
const COUNTING = `${program('solutions/read_measurements.py').trimEnd()}
`.replace('    r = max(periods)\n', '    r = max(periods)\n    print(sum(1 for d in periods if d), r)\n');

test('each won game compares the measurements that revealed r with theory, and the share fits', async ({ page }) => {
  test.setTimeout(240_000);
  expect(COUNTING).toContain('print(sum(1 for d in periods if d), r)');
  await page.goto('./#challenge');
  await page.locator('#student-code').fill(COUNTING);
  const state = page.locator('#student-state');
  const coprime = (r: number): number => Array.from({ length: r }, (_, k) => k).filter((k) => {
    let [x, y] = [k, r];
    while (y) [x, y] = [y, x % y];
    return x === 1;
  }).length;
  let revealed = 0;
  let expected = 0;
  let variance = 0;
  for (let game = 1; game <= 20; game += 1) {
    const previous = (await state.getAttribute('data-run-id')) ?? '';
    await page.locator('#student-step').click();
    await expect(state).not.toHaveAttribute('data-run-id', previous, RUNTIME);
    await expect(state).toHaveAttribute('data-state', 'step', RUNTIME);
    const [shown, r] = (await page.locator('#student-output').innerText()).trim().split(/\s+/).map(Number) as [number, number];
    await expect(page.locator('#student-trial strong')).toHaveText('Periods found and N factored');
    const p = coprime(r) / r;
    await expect(page.locator('#student-trial')).toContainText(
      `In this game ${shown} of the 12 measurements revealed r = ${r}. For r = ${r}, ${coprime(r)} of the ${r} peaks k share no factor with ${r}, so theory expects about ${Math.round(100 * p)}%`,
    );
    revealed += shown;
    expected += (12 * p) / (1 - (1 - p) ** 12);
    variance += 12 * p * (1 - p);
  }
  // 240 measurements. Each reveals r with probability phi(r)/r, and every game has at least one that does.
  expect(Math.abs(revealed - expected)).toBeLessThan(5 * Math.sqrt(variance));
});

/* ---------- The same in every lab ---------- */

const FIRST = EXERCISES[0]!;
const RUNTIME = { timeout: 120_000 };

/** Start a run and wait for that run, not an earlier one, to finish. */
async function run(page: Page, source: string, trials = 10): Promise<string> {
  const state = page.locator('#student-state');
  const previous = await state.getAttribute('data-run-id');
  await page.locator('#student-code').fill(source);
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(state).not.toHaveAttribute('data-run-id', previous ?? '', RUNTIME);
  await expect(state).toHaveAttribute('data-state', /^(complete|error)$/, RUNTIME);
  return (await state.getAttribute('data-state'))!;
}

async function wins(page: Page, source: string, trials = 10): Promise<number> {
  const state = await run(page, source, trials);
  expect(state, await page.locator('#student-state').innerText()).toBe('complete');
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

async function expectError(page: Page, source: string, says: string | RegExp): Promise<void> {
  expect(await run(page, source)).toBe('error');
  await expect(page.locator('#student-state')).toContainText(says);
  await expect(page.locator('#student-wins')).toHaveText('0');
}

test.describe('Python Challenge', () => {
  test.describe.configure({ timeout: 180_000 });

  test('the panel has the shared layout and loads no Python before the first run', async ({ page }) => {
    const runtimeRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/pyodide/')) runtimeRequests.push(request.url());
    });
    await page.goto('.');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText(
      '🎯 Challenge — write your own attack in Python and measure it →',
    );
    await page.locator('.challenge-callout a').click();
    await expect(page).toHaveURL(/#challenge$/);
    await expect(page.locator('#challenge h2').first()).toHaveText('Challenge');
    await expect(page.locator('#challenge h2').first()).toBeInViewport();
    await expect(page.locator('.challenge-kind')).toHaveText(LAB.kind);
    await expect(page.locator('.challenge-level')).toHaveText(LAB.level);
    // The panel stands after every exhibit and before the page's footer and its reading list.
    expect(await page.evaluate((reading) => {
      const panel = document.querySelector('#challenge')!;
      const before = (selector: string) =>
        Boolean(panel.compareDocumentPosition(document.querySelector(selector)!) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { count: document.querySelectorAll('#challenge').length, footer: before('footer'), reading: before(reading) };
    }, LAB.reading)).toEqual({ count: 1, footer: true, reading: true });
    // The reading list keeps every entry that it had. Later additions are welcome.
    expect(await page.locator(`${LAB.reading} li`).count()).toBeGreaterThanOrEqual(LAB.readingItems);
    await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
    await expect(page.locator('#challenge')).toHaveAttribute('data-pyodide-version', '314.0.8');
    expect(
      await page.locator('[data-challenge-part]').evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.challengePart),
      ),
    ).toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);

    for (const exercise of EXERCISES) {
      if (EXERCISES.length > 1) await page.locator('#student-exercise').selectOption(exercise.id);
      await expect(page.locator('#student-code')).toHaveValue(exercise.starter);
      expect(exercise.starter).toContain(LAB.define);
    }
    const kit = page.locator('#student-python-kit a');
    await expect(kit).toHaveAttribute('href', LAB.kit);
    const file = await page.request.get(new URL(LAB.kit, page.url()).href);
    expect(file.status()).toBe(200);
    expect((await file.body()).subarray(0, 2).toString()).toBe('PK');
    expect(runtimeRequests).toEqual([]);
  });

  test('earlier Challenge links open the same panel', async ({ page }) => {
    for (const anchor of ['student-adversary', 'attack-challenge']) {
      await page.goto(`./#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#challenge h2').first()).toBeInViewport();
    }
    await page.evaluate(() => { location.hash = '#attack-challenge'; });
    await expect(page).toHaveURL(/#challenge$/);
  });

  for (const exercise of EXERCISES) {
    test(`${exercise.id}: the solution wins every game, the starter and the control win none`, async ({ page }) => {
      await page.goto('./#challenge');
      if (EXERCISES.length > 1) await page.locator('#student-exercise').selectOption(exercise.id);
      expect(await wins(page, exercise.starter)).toBe(0);
      expect(await wins(page, exercise.control)).toBe(0);
      await expect(page.locator('#student-trial')).toContainText(exercise.controlSays);
      expect(await wins(page, exercise.solution)).toBe(10);
      await expect(page.locator('#student-success')).toHaveText(/100/);

      // The solution on the page is the program that was just measured.
      await page.locator('#student-worked summary').click();
      await expect(page.locator('#student-worked-code')).toHaveText(exercise.solution);
      await page.locator('#student-load-worked').click();
      await expect(page.locator('#student-code')).toHaveValue(exercise.solution);
    });
  }

  test('a result stays until the program really changes, and every run is new', async ({ page }) => {
    await page.goto('./#challenge');
    const state = page.locator('#student-state');
    expect(await wins(page, FIRST.solution)).toBe(10);
    const first = (await state.getAttribute('data-run-id'))!;
    await page.locator('#student-code').dispatchEvent('input');
    await page.locator('#student-trials').dispatchEvent('input');
    await expect(state).toHaveAttribute('data-state', 'complete');
    await expect(state).toHaveAttribute('data-run-id', first);

    await page.locator('#student-code').fill(`${FIRST.solution}\n# a real change\n`);
    await expect(state).toHaveAttribute('data-state', 'retired');
    await expect(state).toContainText('Run again');

    await page.locator('#student-run').click();
    await expect(state).not.toHaveAttribute('data-run-id', first);
    const second = (await state.getAttribute('data-run-id'))!;
    await page.locator('#student-run').dispatchEvent('click');
    await expect(state).toHaveAttribute('data-state', 'complete', RUNTIME);
    await expect(state).toHaveAttribute('data-run-id', second);
  });

  test('breaking a rule of the game is an error, never a win, and the next run is clean', async ({ page }) => {
    await page.goto('./#challenge');
    for (const { body, says } of LAB.misuse) {
      await expectError(page, `${LAB.define}\n    ${body}\n`, says);
    }
    expect(await wins(page, FIRST.solution)).toBe(10);
  });

  test('exceptions, missing answers and endless loops are named, and the next run is clean', async ({ page }) => {
    await page.goto('./#challenge');
    await expectError(page, `${LAB.define}\n    raise RuntimeError("student marker")\n`, 'student marker');
    await expectError(page, `${LAB.define}\n    pass\n`, 'finished without returning anything');
    await expectError(page, `${LAB.define}\n    while True:\n        pass\n`, 'exceeded its 4000 ms time limit');
    expect(await wins(page, FIRST.solution)).toBe(10);
  });

  test('when Python cannot load, the page says so and still offers the kit', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.abort());
    await page.goto('./#challenge');
    await expectError(page, FIRST.solution, 'Python could not be loaded');
    await expect(page.locator('#student-python-kit a')).toBeVisible();
  });

  test('shared links carry the program without running it, and bad links are refused', async ({ page, context }) => {
    await page.goto('./#challenge');
    await page.locator('#student-code').fill(FIRST.control);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').evaluate((node) =>
      (node as HTMLInputElement).value || (node as HTMLAnchorElement).href || node.textContent || '',
    );
    expect(link).toContain('#share=');

    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\n${FIRST.control}`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
    await expect(page.locator('#student-share-link')).toBeHidden();

    for (const [url, opened] of [[link, true], [`${page.url().split('#')[0]}#share=not-really-base64!!`, false]] as const) {
      const other = await context.newPage();
      const requested: string[] = [];
      other.on('request', (request) => requested.push(request.url()));
      await other.goto(url);
      if (opened) await expect(other.locator('#student-code')).toHaveValue(FIRST.control);
      else await expect(other.locator('#student-share-status')).toContainText('damaged');
      await expect(other.locator('#student-completed')).toHaveText('0');
      expect(requested.some((request) => request.includes('/pyodide/'))).toBe(false);
      await other.close();
    }
  });

  for (const [name, width] of [['desktop', 1280], ['phone', 380], ['small phone', 320]] as const) {
    test(`the finished panel passes axe and fits a ${name} screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('./#challenge');
      expect(await wins(page, FIRST.solution)).toBe(10);
      await page.locator('#student-worked summary').click();
      const results = await new AxeBuilder({ page }).include('#challenge').include(LAB.reading).analyze();
      expect(results.violations).toEqual([]);
      const tooWide = await page.locator(`#challenge, ${LAB.reading}`).evaluateAll((nodes) =>
        nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.id),
      );
      expect(tooWide).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});
