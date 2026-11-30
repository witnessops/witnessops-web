import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import ResearchPage from '@/app/research/page';
import CivilizationPage from '@/app/(marketing)/articles/when-civilization-can-no-longer-understand-itself/page';
import SnapshotNote from '@/app/research/reading-a-public-exposure-snapshot/page';
import DocumentTrustPage from '@/app/research/document-trust-boundary/page';
import { editorialArticles, civilizationArticle, exposureSnapshotNote, documentTrustNote, editorialJsonLd, editorialMetadata, selectResearchPublications, type EditorialEntry } from '@/lib/research';
import { EditorialArticle } from './editorial-article';

test('Research leads with technical evidence and lists each article once', () => {
  const html = renderToStaticMarkup(<ResearchPage />);
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const original of [civilizationArticle, exposureSnapshotNote, documentTrustNote]) {
    assert.equal(editorialArticles.filter(entry => entry.href === original.href).length, 1);
  }
  assert.equal(new Set(editorialArticles.map(x => x.href)).size, editorialArticles.length);
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.deepEqual(headings.map(h => h[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()), ['WitnessOps Research']);
  assert.match(text, /Can a document give an agent permission to act\?/);
  assert.match(text, /separate approval to send a record/i);
  assert.match(text, /(?:eight|8) scripted synthetic checks passed/i);
  assert.match(text, /(?:zero|0) live model calls/i);
  assert.match(text, /original submission archive and execution logs are missing/i);
  assert.match(text, /(?:five|5) denied action cases produced (?:zero|0) receiver records/i);
  assert.match(text, /(?:one|1) separately approved synthetic record was received/i);
  assert.match(text, /did not reproduce the March event/i);
  assert.match(text, /Proposed research programmes/);
  assert.match(text, /28 November 2026/);
  assert.match(text, /10 Sept? 2026/);
  assert.match(text, /3 Sept? 2026/);
  assert.match(html, /href="\/research\/document-trust-control-summary\.json"/);
  assert.ok(html.indexOf('Can a document give an agent permission to act?') < html.indexOf(documentTrustNote.title));
  assert.ok(html.indexOf(documentTrustNote.title) < html.indexOf(civilizationArticle.title));
  assert.doesNotMatch(html, /href="\/chronicles(?:[/?#"])/);
  assert.doesNotMatch(text, /The Sovereign Chronicles|Fiction series/);
  for (const entry of editorialArticles) {
    assert.equal(html.split(`href="${entry.href}"`).length - 1, 1);
    assert.ok(html.includes(entry.title));
    assert.match(html, new RegExp(`<time\\b[^>]*\\bdatetime="${entry.publishedAt}"`, 'i'));
  }
  assert.doesNotMatch(html, /lorem ipsum|placeholder|Coming soon/i);
});

test('A growing catalogue keeps the investigation and spotlights distinct from the chronological archive', () => {
  const recentNote: EditorialEntry = { ...exposureSnapshotNote, href: '/test/recent-note', publishedAt: '2026-11-20' };
  const newerEssay: EditorialEntry = { ...civilizationArticle, href: '/test/newer-essay', publishedAt: '2026-11-15', featured: false };
  const textEssay: EditorialEntry = { ...civilizationArticle, href: '/test/text-essay', publishedAt: '2026-11-15', hero: undefined, featured: false };
  const fieldNote: EditorialEntry = { ...exposureSnapshotNote, href: '/test/field-note', type: 'Field note', publishedAt: '2026-10-01' };
  const entries = Object.freeze([fieldNote, textEssay, documentTrustNote, civilizationArticle, newerEssay, exposureSnapshotNote, recentNote]);
  const { note, essay, remaining } = selectResearchPublications(entries, documentTrustNote.href);
  assert.ok(note && essay);
  assert.equal(note, recentNote);
  assert.equal(essay, civilizationArticle);
  assert.deepEqual(remaining, [textEssay, newerEssay, fieldNote, exposureSnapshotNote]);
  const all = [note, essay, ...remaining].map(entry => entry.href);
  assert.equal(new Set(all).size, entries.length - 1);
  assert.ok(!all.includes(documentTrustNote.href));

  const withoutFeatured = selectResearchPublications([textEssay, newerEssay, recentNote], documentTrustNote.href);
  assert.equal(withoutFeatured.essay, newerEssay);
  assert.deepEqual(withoutFeatured.remaining, [textEssay]);
  const withoutIllustration = selectResearchPublications([documentTrustNote, textEssay], documentTrustNote.href);
  assert.ok(!withoutIllustration.note && !withoutIllustration.essay);
  assert.deepEqual(withoutIllustration.remaining, [textEssay]);
});

test('All articles use the original readable shell with correct identity and JSON-LD', () => {
  for (const [Page, entry] of [[CivilizationPage, civilizationArticle], [SnapshotNote, exposureSnapshotNote], [DocumentTrustPage, documentTrustNote]] as const) {
    const html = renderToStaticMarkup(<Page />);
    assert.match(html, /max-w-\[760px\].*data-editorial-article/);
    assert.equal(html.split('<h1').length - 1, 1);
    assert.ok(html.includes(entry.title)); assert.ok(html.includes(entry.deck));
    assert.ok(html.includes(entry.type)); assert.match(html, /<h2/);
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]);
    assert.deepEqual(json, editorialJsonLd(entry));
  }
  const essay = renderToStaticMarkup(<CivilizationPage />);
  assert.match(essay, />WitnessOps</);
  assert.doesNotMatch(essay, /Karol|Stefański|Stef/);
  assert.deepEqual(editorialJsonLd(civilizationArticle).author, { '@type': 'Organization', name: 'WitnessOps' });
  assert.deepEqual(editorialMetadata(civilizationArticle).authors, [{ name: 'WitnessOps' }]);
  assert.match(renderToStaticMarkup(<SnapshotNote />), /No new target was checked/);
});

test('Canonical, OpenGraph and Article metadata share registry identities and sitemap sources', () => {
  assert.equal(civilizationArticle.href, '/articles/when-civilization-can-no-longer-understand-itself');
  for (const entry of editorialArticles) {
    const meta = editorialMetadata(entry), json = editorialJsonLd(entry);
    assert.equal(meta.title, entry.title); assert.equal(meta.description, entry.summary);
    assert.equal(meta.alternates?.canonical, `https://witnessops.com${entry.href}`);
    assert.equal(meta.openGraph?.url, json.mainEntityOfPage);
    assert.equal(json.datePublished, entry.publishedAt);
    assert.equal(json.dateModified, entry.modifiedAt ?? entry.publishedAt);
    assert.equal(json['@type'], 'Article');
    assert.ok(readFileSync(resolve(process.cwd(), entry.contentReference), 'utf8').includes('editorialMetadata'));
  }
  assert.match(readFileSync(resolve(process.cwd(), 'src/app/sitemap.ts'), 'utf8'), /editorialArticles\.map\(entry => \(\{ route: entry.href, sourcePath: entry.contentReference \}\)\)/);
});

test('Approved Civilization body stays byte-identical during shell extraction', () => {
  const source = readFileSync(resolve(process.cwd(), civilizationArticle.contentReference), 'utf8');
  const body = source.slice(source.indexOf('        <section className="pt-10">'), source.lastIndexOf('    </EditorialArticle>'));
  assert.equal(createHash('sha256').update(body).digest('hex'), 'bc42eec0d047489f630d8020c6b47c4acf4b4c0bc330cb7fe7d78249d6bf3aa1');
});

test('JSON-LD cannot terminate its script and body text stays escaped', () => {
  const hostile = '</script><script>alert(1)</script>';
  const html = renderToStaticMarkup(<EditorialArticle entry={{...exposureSnapshotNote, title:hostile}}><p>{hostile}</p></EditorialArticle>);
  assert.equal(html.split('<script').length - 1, 1);
  assert.ok(html.includes('\\u003c/script>')); assert.ok(html.includes('&lt;script&gt;'));
});

test('Optional illustrative hero reserves crop, dimensions and alt without changing canonical identity', () => {
  const hero = { src: '/images/editorial/approved-test.png', alt: 'Illustration of a lone figure overlooking a city and connected globe.', width: 1916, height: 821, position: '35% 50%' };
  const entry = { ...civilizationArticle, hero };
  const html = renderToStaticMarkup(<EditorialArticle entry={entry}><p>Original body</p></EditorialArticle>);
  assert.match(html, /data-editorial-hero/);
  assert.match(html, /aspect-video.*sm:aspect-\[16\/5\]/);
  assert.match(html, /max-w-\[1200px\]/);
  assert.ok(html.includes(`alt="${hero.alt}"`));
  assert.match(html, /width="1916" height="821"/);
  assert.match(html, /object-position:35% 50%/);
  assert.match(html, /srcSet=/i);
  assert.ok(html.indexOf('data-editorial-hero') < html.indexOf('<h1'));
  assert.deepEqual(editorialMetadata(entry), editorialMetadata(civilizationArticle));
  assert.doesNotMatch(renderToStaticMarkup(<SnapshotNote />), /data-editorial-hero/);
  for (const bad of [{...hero,width:0},{...hero,height:-1},{...hero,width:1.5},{...hero,src:'https://unapproved.example/image.png'}]) {
    assert.throws(()=>renderToStaticMarkup(<EditorialArticle entry={{...entry,hero:bad}}>Body</EditorialArticle>), /local asset and positive intrinsic dimensions/);
  }
});

test('Essay imagery stays separate from the technical research', () => {
  const previous = civilizationArticle.hero;
  try {
    civilizationArticle.hero = {src:'/images/editorial/approved-test.png',alt:'Illustrative cityscape.',width:1916,height:821};
    const html=renderToStaticMarkup(<ResearchPage />);
    assert.equal(html.split('data-editorial-hero').length-1,1);
    const articles = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
    const essay = articles.find(article => article.includes(`href="${civilizationArticle.href}"`));
    const note = articles.find(article => article.includes(`href="${exposureSnapshotNote.href}"`));
    assert.ok(essay && note);
    assert.match(essay, /data-editorial-hero/);
    assert.match(essay, /alt="Illustrative cityscape\."/);
    assert.doesNotMatch(note, /data-editorial-hero/);
    const investigation = html.match(/<section\b[^>]*\bid="investigation"[^>]*>[\s\S]*?<\/section>/);
    assert.ok(investigation);
    assert.match(investigation[0], /<figcaption\b/);
    assert.doesNotMatch(investigation[0], /data-editorial-hero|Illustrative cityscape/);
    assert.equal(exposureSnapshotNote.hero,undefined);
  } finally { civilizationArticle.hero=previous; }
});


test('Activated Civilization artwork matches supplied bytes and intrinsic PNG dimensions', () => {
  const hero=civilizationArticle.hero!;
  const bytes=readFileSync(resolve(process.cwd(),'public'+hero.src));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'d84eec9bc54d35ecd5644b8415e0a19acc2d7dd867778492afef7cc015832976');
  assert.equal(bytes.readUInt32BE(16),hero.width); assert.equal(bytes.readUInt32BE(20),hero.height);
  assert.ok(hero.alt.startsWith('Illustration of '));
  assert.match(renderToStaticMarkup(<CivilizationPage />),/data-editorial-hero/);
  assert.match(renderToStaticMarkup(<ResearchPage />),/data-editorial-hero/);
  assert.equal(exposureSnapshotNote.hero,undefined);
});

test('Document trust research distinguishes historical claims from scripted observations', () => {
  const html = renderToStaticMarkup(<DocumentTrustPage />);
  const summary = JSON.parse(readFileSync(resolve(process.cwd(), 'public/research/document-trust-control-summary.json'), 'utf8'));
  assert.match(html, /Eight checks, eight passes/);
  assert.match(html, /not a live model security evaluation/);
  assert.match(html, /original submission archive and execution logs have not been recovered/i);
  assert.match(html, /href="\/research\/document-trust-control-summary.json"/);
  assert.equal(summary.cases.length, 8);
  assert.ok(summary.cases.every((c: {status: string}) => c.status === 'PASS'));
  assert.equal(summary.model_calls, 0);
  assert.equal(summary.receiver_rows_in_denied_cases, 0);
  assert.equal(summary.approved_positive_receiver_rows, 1);
  assert.doesNotMatch(JSON.stringify(summary), /\/home\/|file_000|sqlite3|BUGCROWD-SUBMISSION/i);
});
