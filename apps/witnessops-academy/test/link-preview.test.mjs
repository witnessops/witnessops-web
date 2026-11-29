import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const PREVIEW_URL = 'https://academy.witnessops.com/og-academy.png';
const PREVIEW_SHA256 = '3b2c8b3f8fa7d7085ad948e55658db83c891b27c62ad25868e3e0e9d5ba29174';

test('home page declares the Academy link-preview image without changing title or adding a price', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const meta = (attr, key) => {
    const prefix = `<meta ${attr}="${key}" content="`;
    const start = head.indexOf(prefix);
    if (start === -1) return undefined;
    const valueStart = start + prefix.length;
    return head.slice(valueStart, head.indexOf('"', valueStart));
  };
  assert.match(head, /<title>WitnessOps Academy<\/title>/);
  assert.equal(meta('property', 'og:image'), PREVIEW_URL);
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '627');
  assert.equal(meta('property', 'og:image:alt'), 'WitnessOps Academy');
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  assert.equal(meta('name', 'twitter:image'), PREVIEW_URL);
  assert.doesNotMatch(head, /[€$£]|\bPLN\b|\bEUR\b|\bUSD\b|price/i);
});

test('link-preview image is the approved 1200x627 PNG', async () => {
  const png = await readFile(new URL('../public/og-academy.png', import.meta.url));
  assert.equal(createHash('sha256').update(png).digest('hex'), PREVIEW_SHA256);
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 627);
});
