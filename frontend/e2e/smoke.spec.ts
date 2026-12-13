import fs from 'node:fs';
import { test, expect, Page } from '@playwright/test';

const shots = process.env['SHOTS_DIR'] ?? 'test-results/screenshots';
fs.mkdirSync(shots, { recursive: true });
const consoleErrors: string[] = [];

async function trackErrors(page: Page) {
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text();
      if (!text.includes('fonts.googleapis.com') && !text.includes('fonts.gstatic.com')) {
        consoleErrors.push(`console: ${text}`);
      }
    }
  });
}

test('public landing page renders', async ({ page }) => {
  await trackErrors(page);
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('From');
  await expect(page.getByText('A curriculum,')).toBeVisible();
  expect(await page.evaluate(() => (window as any).MandarinAcademyAgent?.name)).toBe('Mandarin Academy');
  await page.screenshot({ path: `${shots}/01-landing.png`, fullPage: true });
});

test('discovery assets are served', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain('Sitemap: https://linghwa.nevatal.id/sitemap.xml');

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()['content-type']).toMatch(/xml/);
  expect(await sitemap.text()).toContain('<loc>https://linghwa.nevatal.id/en/</loc>');

  const agent = await request.get('/agent.js');
  expect(agent.status()).toBe(200);
  expect(agent.headers()['content-type']).toContain('javascript');
  expect(await agent.text()).toContain('MandarinAcademyAgent');

  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain('Canonical: https://linghwa.nevatal.id/');
});

test('login and core learner routes render', async ({ page }) => {
  await trackErrors(page);
  await loginWithUi(page);
  await expect(page.locator('h1')).toContainText('Ariana');
  await page.screenshot({ path: `${shots}/02-dashboard.png`, fullPage: true });

  const routes = [
    ['/paths', 'Your learning path'],
    ['/courses', 'Courses'],
    ['/vocabulary', 'Vocabulary'],
    ['/dictionary', 'Find the word'],
    ['/grammar', 'The architecture of Chinese'],
    ['/characters', 'Read the logic inside Hanzi'],
    ['/pronunciation', 'Build the sound system first'],
    ['/listening', 'Train the ear before the answer'],
    ['/speaking', 'Use it out loud, early'],
    ['/reading', 'Read at the edge of your level'],
    ['/writing', 'Write to make thinking visible'],
    ['/translation', 'Why translations differ'],
    ['/tutor', 'What would you like'],
    ['/exams', 'Know the room before the day'],
    ['/progress', 'My progress'],
    ['/leaderboard', 'Leaderboard'],
    ['/settings', 'Settings'],
  ];
  for (const [route, heading] of routes) {
    await page.goto(route);
    await expect(page.locator('body')).toContainText(heading, { timeout: 12_000 });
  }
  await page.goto('/dashboard');
  await page.screenshot({ path: `${shots}/03-dashboard-return.png` });
});

test('lesson and exercise flow', async ({ page }) => {
  await trackErrors(page);
  await loginWithUi(page);
  await page.goto('/courses/hsk-2-core');
  await expect(page.locator('h1')).toContainText('HSK 2');
  const firstLesson = page.locator('.lesson-row').first();
  await firstLesson.click();
  await expect(page.locator('.lesson-head h1')).toBeVisible();
  await page.screenshot({ path: `${shots}/04-lesson.png`, fullPage: true });
  await expect(page.locator('app-exercise-player')).toBeVisible();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: /Check answer/i }).click();
  await expect(page.locator('.result-box')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: `${shots}/05-exercise-result.png` });
});

test('characters stroke writer loads', async ({ page }) => {
  await trackErrors(page);
  await loginWithUi(page);
  await page.goto('/characters/学');
  await expect(page.locator('.big-char')).toContainText('学');
  await page.waitForTimeout(1000);
  await expect(page.locator('.writer-canvas svg')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: `${shots}/06-character.png`, fullPage: true });
});

test('exam briefing and session launch', async ({ page }) => {
  await trackErrors(page);
  await loginWithUi(page);
  await page.goto('/exams/hsk1-mock');
  await expect(page.locator('h1')).toContainText('HSK 1 Mock');
  await page.getByRole('button', { name: /Begin examination/i }).click();
  await page.waitForURL(/\/exams\/hsk1-mock\/take\//);
  await expect(page.locator('.question-wrap')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('.timer')).toBeVisible();
  await page.screenshot({ path: `${shots}/07-exam-session.png`, fullPage: true });
});

test('admin console renders', async ({ page }) => {
  await trackErrors(page);
  await page.goto('/login');
  await page.getByLabel('Email address').fill('admin@mandarin.academy');
  await page.locator('input[name="password"]').fill('Admin123!');
  await page.getByRole('button', { name: /^Sign in/i }).click();
  await page.waitForURL('**/dashboard');
  await page.goto('/admin');
  await expect(page.getByText('Academy operations')).toBeVisible();
  await expect(page.locator('.stat-card').first()).toBeVisible();
  await page.screenshot({ path: `${shots}/08-admin.png`, fullPage: true });
});


test('login page exposes no demo credentials and links to guest access', async ({ page }) => {
  await page.goto('/login');
  const body = await page.locator('body').innerText();
  expect(body).not.toContain('Mandarin123');
  expect(body).not.toContain('Use demo');
  await expect(page.getByText('Continue without an account')).toBeVisible();
});

test('guest can learn, practice, and use the tutor without an account', async ({ page }) => {
  await trackErrors(page);
  await page.goto('/courses');
  await expect(page.locator('.course-card').first()).toBeVisible({ timeout: 12_000 });
  await page.goto('/courses/hsk-2-core');
  await expect(page.locator('h1')).toContainText('HSK 2');
  await page.getByRole('link', { name: /Start learning/i }).click();
  await expect(page.getByText('Guest mode', { exact: true })).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('app-exercise-player')).toBeVisible();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: /Check answer/i }).click();
  await expect(page.locator('.result-box')).toBeVisible({ timeout: 12_000 });

  await page.goto('/vocabulary');
  await page.getByRole('button', { name: /review/i }).first().click();
  await expect(page.locator('.guest-review-banner')).toBeVisible({ timeout: 10_000 });
  await page.locator('.flashcard').click();
  await page.locator('.rating.good').click();

  await page.goto('/tutor');
  await expect(page.locator('.guest-tutor-note')).toBeVisible({ timeout: 10_000 });
  await page.locator('.suggestion-grid button').first().click();
  await expect(page.locator('.message:not(.user)').last()).toContainText(/Mandarin|中文|很好|你好/i, { timeout: 20_000 });
  await page.screenshot({ path: `${shots}/13-guest-learning.png`, fullPage: true });
});

test('guest can start a mock exam', async ({ page }) => {
  await page.goto('/exams/hsk1-mock');
  await expect(page.getByRole('button', { name: /Take guest examination/i })).toBeVisible();
  await page.getByRole('button', { name: /Take guest examination/i }).click();
  await page.waitForURL(/\/exams\/hsk1-mock\/take\/0/);
  await expect(page.locator('.question-wrap')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('.question-palette, .palette')).toBeVisible();
  await expect(page.locator('.guest-save')).toBeVisible();
  await page.screenshot({ path: `${shots}/14-guest-exam.png` });
});

test.afterAll(() => {
  if (consoleErrors.length) {
    console.log('BROWSER_ERRORS:\n' + consoleErrors.join('\n'));
  }
});


async function loginWithUi(page: Page) {
  await page.goto('/login');
  await page.locator('input[name="email"]').fill('demo@mandarin.academy');
  await page.locator('input[name="password"]').fill('Mandarin123!');
  await page.getByRole('button', { name: /^Sign in/i }).click();
  await page.waitForURL('**/dashboard');
}

async function loginWithApi(page: Page) {
  await page.goto('/');
  const token = await page.evaluate(async () => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@mandarin.academy', password: 'Mandarin123!' }),
    });
    const data = await response.json();
    return data.access_token as string;
  });
  await page.evaluate((value) => localStorage.setItem('mandarin_academy_token', value), token);
  await page.goto('/dashboard');
  await expect(page.locator('h1')).toContainText('Ariana');
}

test('spaced repetition session advances', async ({ page }) => {
  await trackErrors(page);
  await loginWithApi(page);
  await page.goto('/vocabulary');
  await page.getByRole('button', { name: /review/i }).first().click();
  await expect(page.locator('.flashcard')).toBeVisible({ timeout: 10_000 });
  await page.locator('.flashcard').click();
  await expect(page.locator('.rating-row')).toBeVisible();
  await page.locator('.rating.good').click();
  await expect(page.locator('.session-top')).toBeVisible();
  await page.screenshot({ path: `${shots}/09-vocabulary-review.png` });
});

test('writing receives local rubric feedback', async ({ page }) => {
  await trackErrors(page);
  await loginWithApi(page);
  await page.goto('/writing');
  await expect(page.locator('.writing-editor')).toBeVisible({ timeout: 10_000 });
  await page.locator('.writing-editor').fill('上个周末我和朋友去了公园。因为天气很好，所以我们很开心。虽然有一点累，但是我觉得很有意思。');
  await page.getByRole('button', { name: /Get feedback/i }).click();
  await expect(page.locator('.feedback-card')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.feedback-card')).toContainText('100');
  await page.screenshot({ path: `${shots}/10-writing-feedback.png`, fullPage: true });
});

test('AI tutor responds to a suggested prompt', async ({ page }) => {
  await trackErrors(page);
  await loginWithApi(page);
  await page.goto('/tutor');
  await expect(page.locator('.suggestion-grid button').first()).toBeVisible({ timeout: 10_000 });
  await page.locator('.suggestion-grid button').first().click();
  await expect(page.locator('.message:not(.user)').last()).toContainText(/Mandarin|中文|很好|你好/i, { timeout: 20_000 });
  await page.screenshot({ path: `${shots}/11-tutor.png` });
});

test('exam can be completed and reviewed', async ({ page }) => {
  test.setTimeout(90_000);
  await trackErrors(page);
  await loginWithApi(page);
  await page.goto('/exams/hsk1-mock');
  await page.getByRole('button', { name: /Begin examination/i }).click();
  await page.waitForURL(/\/exams\/hsk1-mock\/take\//);
  await expect(page.locator('.question-wrap')).toBeVisible({ timeout: 12_000 });

  for (let index = 0; index < 10; index++) {
    await page.waitForTimeout(450);
    const options = page.locator('.exam-option:visible');
    if (await options.count()) {
      await options.first().click({ timeout: 5_000 });
    } else if (await page.locator('.order-bank button').count()) {
      const bankCount = await page.locator('.order-bank button').count();
      for (let token = 0; token < bankCount; token++) {
        await page.locator('.order-bank button').first().click({ timeout: 5_000 });
      }
    } else if (await page.locator('.blank-area input').count()) {
      await page.locator('.blank-area input').first().fill('是');
    } else if (await page.locator('.question-body textarea').count()) {
      await page.locator('.question-body textarea').first().fill('我觉得学习中文很有意思，因为我想去中国工作。');
    }
    const next = page.getByRole('button', { name: /Next question/i });
    if (await next.count()) {
      await next.click();
      await page.waitForTimeout(200);
    } else {
      await page.getByRole('main').getByRole('button', { name: /Review & submit/i }).click();
      break;
    }
  }
  await expect(page.locator('.submit-modal')).toBeVisible();
  await page.getByRole('button', { name: /^Submit examination/i }).click();
  await expect(page.locator('.result-hero')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Examination result')).toBeVisible();
  await expect(page.locator('.review-section')).toBeVisible();
  await page.screenshot({ path: `${shots}/12-exam-result.png`, fullPage: true });
});
