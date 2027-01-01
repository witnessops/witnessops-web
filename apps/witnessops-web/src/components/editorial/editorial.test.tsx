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
import { editorialArticles, civilizationArticle, exposureSnapshotNote, documentTrustNote, agentSuccessPreview, editorialJsonLd, editorialMetadata, selectResearchPublications, type EditorialEntry } from '@/lib/research';
import { EditorialArticle } from './editorial-article';

test('Research leads with one bounded publication summary and lists each article once', () => {
  const html = renderToStaticMarkup(<ResearchPage />);
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const original of [civilizationArticle, exposureSnapshotNote, documentTrustNote]) {
    assert.equal(editorialArticles.filter(entry => entry.href === original.href).length, 1);
  }
  assert.equal(new Set(editorialArticles.map(x => x.href)).size, editorialArticles.length);
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.deepEqual(headings.map(h => h[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()), ['WitnessOps Research']);
  assert.match(text, /Latest publication/);
  assert.ok(text.includes(documentTrustNote.summary));
  assert.match(text, /Eight offline control checks/);
  assert.match(text, /historical research lead remains separate from the new synthetic results/i);
  assert.doesNotMatch(text, /Evidence behind the investigation|Proposed research programmes|Open questions/);
  assert.doesNotMatch(html, /aria-label="Research sections"|<img\b/);
  assert.match(text, /28 November 2026/);
  assert.match(text, /10 Sept? 2026/);
  assert.match(text, /3 Sept? 2026/);
  assert.match(html, /id="publications"/);
  assert.ok(html.indexOf(documentTrustNote.title) < html.indexOf(exposureSnapshotNote.title));
  assert.ok(html.indexOf(exposureSnapshotNote.title) < html.indexOf(civilizationArticle.title));
  assert.doesNotMatch(html, /href="\/chronicles(?:[/?#"])/);
  assert.doesNotMatch(text, /The Sovereign Chronicles|Fiction series/);
  for (const entry of editorialArticles) {
    assert.equal(html.split(`href="${entry.href}"`).length - 1, 1);
    assert.ok(html.includes(entry.title));
    assert.match(html, new RegExp(`<time\\b[^>]*\\bdatetime="${entry.publishedAt}"`, 'i'));
  }
  assert.doesNotMatch(html, /lorem ipsum|placeholder|Coming soon/i);
});

test('A growing catalogue lists every publication except the featured entry in chronological order', () => {
  const recentNote: EditorialEntry = { ...exposureSnapshotNote, href: '/test/recent-note', publishedAt: '2026-11-20' };
  const newerEssay: EditorialEntry = { ...civilizationArticle, href: '/test/newer-essay', publishedAt: '2026-11-15', featured: false };
  const textEssay: EditorialEntry = { ...civilizationArticle, href: '/test/text-essay', publishedAt: '2026-11-15', hero: undefined, featured: false };
  const fieldNote: EditorialEntry = { ...exposureSnapshotNote, href: '/test/field-note', type: 'Field note', publishedAt: '2026-10-01' };
  const entries = Object.freeze([fieldNote, textEssay, documentTrustNote, civilizationArticle, newerEssay, exposureSnapshotNote, recentNote]);
  const [lead, ...publications] = selectResearchPublications(entries);
  assert.equal(lead, documentTrustNote);
  assert.deepEqual(publications, [recentNote, textEssay, newerEssay, fieldNote, exposureSnapshotNote, civilizationArticle]);
  const all = publications.map(entry => entry.href);
  assert.equal(new Set(all).size, entries.length - 1);
  assert.ok(!all.includes(documentTrustNote.href));

  assert.deepEqual(selectResearchPublications([textEssay, newerEssay, recentNote]), [recentNote, textEssay, newerEssay]);
  const future = { ...recentNote, href: '/test/future', publishedAt: '2027-01-02' };
  const [nextLead, ...archive] = selectResearchPublications([...entries, future]);
  assert.equal(nextLead, future);
  assert.deepEqual(archive, [documentTrustNote, ...publications]);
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
  const preview = renderToStaticMarkup(<EditorialArticle entry={agentSuccessPreview}><p>Preview body</p></EditorialArticle>);
  assert.match(preview, /href="\/research#publications"/);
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

test('Research discovery stays textual while approved artwork remains on its article', () => {
  assert.doesNotMatch(renderToStaticMarkup(<ResearchPage />), /data-editorial-hero|<figure\b|<img\b/);
  assert.match(renderToStaticMarkup(<CivilizationPage />), /data-editorial-hero/);
  assert.equal(exposureSnapshotNote.hero, undefined);
});


test('Activated Civilization artwork matches supplied bytes and intrinsic PNG dimensions', () => {
  const hero=civilizationArticle.hero!;
  const bytes=readFileSync(resolve(process.cwd(),'public'+hero.src));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'d84eec9bc54d35ecd5644b8415e0a19acc2d7dd867778492afef7cc015832976');
  assert.equal(bytes.readUInt32BE(16),hero.width); assert.equal(bytes.readUInt32BE(20),hero.height);
  assert.ok(hero.alt.startsWith('Illustration of '));
  assert.match(renderToStaticMarkup(<CivilizationPage />),/data-editorial-hero/);
  assert.equal(exposureSnapshotNote.hero,undefined);
});

test('Document trust research distinguishes historical claims from scripted observations', () => {
  const html = renderToStaticMarkup(<DocumentTrustPage />);
  const summary = JSON.parse(readFileSync(resolve(process.cwd(), 'public/research/document-trust-control-summary.json'), 'utf8'));
  assert.match(html, /Eight checks, eight passes/);
  assert.match(html, /not a live model security evaluation/);
  assert.match(html, /original submission archive and execution logs have not been recovered/i);
  assert.match(html, /No model was called and no data was sent to a real recipient/);
  assert.match(html, /Five denied action cases left zero rows/);
  assert.match(html, /separately approved positive control produced one fictional record; a repeated action was denied/);
  assert.match(html, /not a live model security evaluation or a reproduction of the historical experiment/);
  assert.match(html, /href="\/research\/document-trust-control-summary.json"/);
  assert.equal(summary.cases.length, 8);
  assert.ok(summary.cases.every((c: {status: string}) => c.status === 'PASS'));
  assert.equal(summary.model_calls, 0);
  assert.equal(summary.receiver_rows_in_denied_cases, 0);
  assert.equal(summary.approved_positive_receiver_rows, 1);
  assert.doesNotMatch(JSON.stringify(summary), /\/home\/|file_000|sqlite3|BUGCROWD-SUBMISSION/i);
});
