const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const page = read('exhibition/index.html');
const home = read('index.html');
const origin = 'https://ivosart.com';

test('homepage exposes the exhibition and keeps the original browsing and inquiry routes', () => {
  const actions = home.match(/<div class="hero-actions">([\s\S]*?)<\/div>/)[1];
  assert.match(actions, /href="\/exhibition\/"[^]*?Enter the Exhibition/);
  assert.match(actions, /href="#works"/);
  assert.match(actions, /href="#inquire"/);
  assert.match(home.match(/<div class="mm"[^>]*>([^]*?)<\/div>/)[1], /href="\/exhibition\/"/);
  assert.ok(read('sitemap.xml').includes('<loc>https://ivosart.com/exhibition/</loc>'));
});

test('the public exhibition has local resources and an analytics settings container', () => {
  for (const [,url] of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(root, url)), url);
  }
  for (const [,url] of read('exhibition/style.css').matchAll(/url\(\.\/([^)]+)\)/g)) {
    assert.ok(fs.existsSync(path.join(root, 'exhibition', url)), url);
  }
  for (const p of ['hall-arch','hall-near','hall-far','hall-bench','mobi-arch','mobi-far','mobi-near']) {
    assert.ok(fs.existsSync(path.join(root, 'exhibition/room', p + '.webp')), p);
  }
  assert.match(page, /id="analytics-controls"/);
  assert.doesNotMatch(page, /chatgpt\.site/);
});

test('all six chapters match the catalogue, original photos, artwork pages and prefilled inquiries', async () => {
  const { works } = await import('../exhibition/paintings.js');
  const originals = require('../assets/original-works').slice(0, 6);
  const { imageSize } = require('../scripts/image-size');
  assert.equal(works.length, 6);
  for (const [i, work] of works.entries()) {
    const expected = originals[i];
    assert.equal(work.title, expected.title);
    assert.equal(work.src, '/images/' + expected.img);
    assert.equal([work.medium, work.size, work.year].join(' · '), expected.medium);
    assert.equal(work.href, origin + '/artworks/' + expected.slug + '/');
    assert.ok(fs.existsSync(path.join(root, new URL(work.href).pathname, 'index.html')));
    assert.equal(work.ask, origin + '/?work=' + encodeURIComponent(expected.title) + '#inquire');
    const { width, height } = imageSize(path.join(root, work.src));
    const [x,y,w,h] = work.rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= width && y+h <= height);
  }
});
