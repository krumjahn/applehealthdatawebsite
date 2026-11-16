const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'blog/hermes-apple-health.html'), 'utf8');

test('Hermes article hero is accessible, sized and not lazy loaded', () => {
  const hero = page.match(/<figure class="hermes-hero">([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(hero);
  assert.match(hero, /src="\/images\/blog\/hermes-apple-health.svg"/);
  assert.match(hero, /width="1200" height="630"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /alt="[^"]*Conceptual illustration[^"]*"/);
  assert.doesNotMatch(hero, /loading="lazy"/);
  assert.match(hero, /same Mac with authentication and explicit opt-in/);
  assert.match(hero, /Selected results may reach your configured model provider/);
});

test('Hermes social preview uses a real 1200 by 630 PNG and matches structured data', () => {
  const url = 'https://applehealthdata.com/images/blog/hermes-apple-health.png';
  assert.ok(page.includes(`<meta property="og:image" content="${url}">`));
  assert.ok(page.includes(`<meta name="twitter:image" content="${url}">`));
  assert.match(page, /name="twitter:card" content="summary_large_image"/);
  const structured = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(structured.image, url);
  const png = fs.readFileSync(path.join(root, 'images/blog/hermes-apple-health.png'));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('Hermes vector illustration is self-contained and has descriptive metadata', () => {
  const svg = fs.readFileSync(path.join(root, 'images/blog/hermes-apple-health.svg'), 'utf8');
  assert.match(svg, /<title>Apple Health Data connects to Hermes<\/title>/);
  assert.match(svg, /No personal health measurements are shown/);
  assert.doesNotMatch(svg, /<script|<foreignObject|<image|(?:href|src)="https?:/i);
});
