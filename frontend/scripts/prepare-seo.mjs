import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const fallbackOrigin = 'https://linghwa.nevatal.id';
const siteUrl = (process.env.SITE_URL || fallbackOrigin).replace(/\/+$/, '');
const outputDir = resolve('dist/frontend/browser');
const locales = ['en', 'zh-CN', 'ja', 'hi', 'id', 'es', 'ru'];
const localeNames = {
  en: 'en',
  'zh-CN': 'zh-CN',
  ja: 'ja',
  hi: 'hi',
  id: 'id',
  es: 'es',
  ru: 'ru',
};
const openGraphLocales = {
  en: 'en_US',
  'zh-CN': 'zh_CN',
  ja: 'ja_JP',
  hi: 'hi_IN',
  id: 'id_ID',
  es: 'es_ES',
  ru: 'ru_RU',
};
const publicPages = [
  { path: '', titleKey: 'title', descriptionKey: 'description', frequency: 'weekly', priority: '1.0' },
  { path: 'login', titleKey: 'login_title', descriptionKey: 'login_description', frequency: 'monthly', priority: '0.5' },
  { path: 'register', titleKey: 'register_title', descriptionKey: 'register_description', frequency: 'monthly', priority: '0.6' },
];
const restrictedRoutes = [
  'dashboard', 'paths', 'courses', 'lessons', 'vocabulary', 'dictionary', 'grammar', 'characters',
  'pronunciation', 'listening', 'speaking', 'reading', 'writing', 'translation', 'tutor', 'exams',
  'progress', 'leaderboard', 'settings', 'teacher', 'admin',
];

if (!/^https?:\/\/[^\s]+$/.test(siteUrl)) {
  throw new Error(`SITE_URL must be an absolute http(s) URL, received: ${siteUrl}`);
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function pageUrl(locale, path) {
  return `${siteUrl}/${locale}${path ? `/${path}` : '/'}`;
}

function staticHeadTags(locale, path, title, description) {
  const canonical = pageUrl(locale, path);
  const alternates = locales.map((code) =>
    `<link rel="alternate" hreflang="${localeNames[code]}" href="${pageUrl(code, path)}" />`
  );
  alternates.push(`<link rel="alternate" hreflang="x-default" href="${pageUrl('en', path)}" />`);
  return [
    `<meta name="robots" content="index,follow" />`,
    `<link rel="canonical" href="${canonical}" />`,
    ...alternates,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:locale" content="${openGraphLocales[locale]}" />`,
    ...locales.filter((code) => code !== locale).map((code) =>
      `<meta property="og:locale:alternate" content="${openGraphLocales[code]}" />`
    ),
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  ].join('\n    ');
}

function renderLocalizedIndex(template, locale, path, title, description) {
  const metaDescription = `<meta name="description" content="${escapeHtml(description)}" />`;
  return template
    .replace(/<html\s+lang="[^"]*"/, `<html lang="${locale}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description"[^>]*\/?\s*>/, metaDescription)
    .replace('</head>', `    ${staticHeadTags(locale, path, title, description)}\n  </head>`);
}

const baseIndex = await readFile(resolve(outputDir, 'index.html'), 'utf8');
const sitemapEntries = [];

for (const locale of locales) {
  const dictionary = JSON.parse(await readFile(resolve('src/locales', locale, 'seo.json'), 'utf8'));

  for (const page of publicPages) {
    const title = dictionary[page.titleKey] || dictionary.title;
    const description = dictionary[page.descriptionKey] || dictionary.description;
    const html = renderLocalizedIndex(baseIndex, locale, page.path, title, description);
    const pageDir = resolve(outputDir, locale, page.path);
    await mkdir(pageDir, { recursive: true });
    await writeFile(resolve(pageDir, 'index.html'), html, 'utf8');

    const alternates = locales.map((code) =>
      `    <xhtml:link rel="alternate" hreflang="${localeNames[code]}" href="${pageUrl(code, page.path)}" />`
    ).join('\n');
    sitemapEntries.push([
      '  <url>',
      `    <loc>${pageUrl(locale, page.path)}</loc>`,
      alternates,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('en', page.path)}" />`,
      `    <changefreq>${page.frequency}</changefreq>`,
      `    <priority>${page.priority}</priority>`,
      '  </url>',
    ].join('\n'));
  }
}

await writeFile(resolve(outputDir, 'index.html'), renderLocalizedIndex(baseIndex, 'en', '',
  JSON.parse(await readFile(resolve('src/locales/en/seo.json'), 'utf8')).title,
  JSON.parse(await readFile(resolve('src/locales/en/seo.json'), 'utf8')).description
), 'utf8');

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...sitemapEntries,
  '</urlset>',
  '',
].join('\n');
await writeFile(resolve(outputDir, 'sitemap.xml'), sitemap, 'utf8');

const robotsTemplate = await readFile(resolve('public/robots.txt'), 'utf8');
const localizedRestrictions = locales.flatMap((locale) =>
  restrictedRoutes.map((route) => `Disallow: /${locale}/${route}`)
).join('\n');
const robots = robotsTemplate
  .replace(/^Sitemap:.*$/m, `${localizedRestrictions}\n\nSitemap: ${siteUrl}/sitemap.xml`)
  .split(fallbackOrigin).join(siteUrl);
await writeFile(resolve(outputDir, 'robots.txt'), robots, 'utf8');

for (const file of ['agent.js', 'llms.txt']) {
  const path = resolve(outputDir, file);
  const source = await readFile(path, 'utf8');
  await writeFile(path, source.split(fallbackOrigin).join(siteUrl), 'utf8');
}

console.log(`SEO: generated ${sitemapEntries.length} localized URLs for ${locales.length} locales at ${siteUrl}`);
