import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const fallbackOrigin = 'https://linghwa.nevatal.id';
const siteUrl = (process.env.SITE_URL || fallbackOrigin).replace(/\/+$/, '');
const outputDir = resolve('dist/frontend/browser');
const files = ['sitemap.xml', 'robots.txt', 'agent.js', 'llms.txt'];

if (!/^https?:\/\/[^\s]+$/.test(siteUrl)) {
  throw new Error(`SITE_URL must be an absolute http(s) URL, received: ${siteUrl}`);
}

for (const file of files) {
  const path = resolve(outputDir, file);
  const source = await readFile(path, 'utf8');
  const result = source.split(fallbackOrigin).join(siteUrl);
  await writeFile(path, result, 'utf8');
  console.log(`SEO: ${file} → ${siteUrl}`);
}
