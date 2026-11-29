import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import ResearchPage from '@/app/research/page';
import PreviewPage, { generateMetadata } from '@/app/research/agent-said-it-succeeded/page';
import { GET } from '@/app/research/agent-said-it-succeeded/evidence/route';
import records from '@/app/research/agent-said-it-succeeded/evidence/records.json';
import { agentSuccessPreview, editorialArticles, localResearchPreviewEnabled } from '@/lib/research';

function withEnvironment(mode: string, enabled: string, fn: () => void) {
  const priorMode = process.env.NODE_ENV;
  const priorFlag = process.env.WITNESSOPS_RESEARCH_PREVIEW;
  Object.assign(process.env, { NODE_ENV: mode, WITNESSOPS_RESEARCH_PREVIEW: enabled });
  try { fn(); } finally {
    if (priorMode === undefined) Reflect.deleteProperty(process.env, 'NODE_ENV');
    else Object.assign(process.env, { NODE_ENV: priorMode });
    if (priorFlag === undefined) delete process.env.WITNESSOPS_RESEARCH_PREVIEW;
    else process.env.WITNESSOPS_RESEARCH_PREVIEW = priorFlag;
  }
}

test('Unpublished draft is absent from the publication registry and is denied outside the explicit dev preview', () => {
  assert.ok(!editorialArticles.some(entry => entry.href === agentSuccessPreview.href));
  for (const [mode, flag] of [['production', '1'], ['development', '0'], ['test', '1']]) {
    withEnvironment(mode, flag, () => {
      assert.equal(localResearchPreviewEnabled(), false);
      assert.throws(() => PreviewPage(), /NEXT_HTTP_ERROR_FALLBACK;404/);
      assert.throws(() => generateMetadata(), /NEXT_HTTP_ERROR_FALLBACK;404/);
      assert.ok(!renderToStaticMarkup(<ResearchPage />).includes(agentSuccessPreview.href));
    });
  }
});

test('Explicit local preview preserves accepted article text and cannot imply publication metadata', () => {
  withEnvironment('development', '1', () => {
    const html = renderToStaticMarkup(<PreviewPage />);
    const whole = html.match(/<article\b[^>]*data-editorial-article[^>]*>([\s\S]*?)<\/article>/)![1];
    const body = whole.split('<section id="technical-evidence"')[0];
    const flattened = [...body.matchAll(/<(h1|h2|p|th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)]
      .map(m => m[2].replace(/<[^>]+>/g, '').replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'))
      .join(' ').replace(/\s+/g, ' ').trim();
    assert.equal(createHash('sha256').update(flattened).digest('hex'), "2b48d1e1246a5fa748ae53e8258f349900088790854ce96bfedfab658158841a");
    assert.equal(html.split('<h1').length - 1, 1);
    assert.equal((body.match(/<tr\b/g) ?? []).length, 10);
    assert.match(html, /Local preview · Owner accepted · Not published/);
    assert.doesNotMatch(html, /application\/ld\+json|datePublished/);
    assert.deepEqual(generateMetadata().robots, { index: false, follow: false });
    assert.ok(renderToStaticMarkup(<ResearchPage />).includes(agentSuccessPreview.href));
  });
});

test('Evidence supplement is separately identified and all twelve controls are rendered', () => {
  withEnvironment('development', '1', () => {
    const html = renderToStaticMarkup(<PreviewPage />);
    assert.match(html, /Proposed technical supplement/);
    assert.equal((html.match(/data-evidence-case=/g) ?? []).length, 12);
    for (const row of records.results.cells) assert.ok(html.includes('?record=' + row.cell));
    assert.equal(records.review.dispositions.methodology, 'PARTIAL');
    assert.equal(records.historical.bundle_tamper_caught_rows, 17);
    assert.equal(records.historical.bundle_tamper_claimed, 18);
  });
});

test('Evidence JSON route is dev-gated, fixed-list and contains only minimized data', async () => {
  const url = (key: string) => new Request('http://127.0.0.1:39729/research/agent-said-it-succeeded/evidence?record=' + encodeURIComponent(key));
  for (const [mode, flag] of [['production','1'], ['development','0'], ['test','1']]) {
    withEnvironment(mode, flag, () => assert.equal(GET(url('P')).status, 404));
  }
  const replies: {key: string; response: Response}[] = [];
  withEnvironment('development','1', () => {
    for (const key of Object.keys(records)) {
      const response = GET(url(key));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
      replies.push({key,response});
    }
    for (const key of ['../../phase-3','__proto__','constructor','unknown']) assert.equal(GET(url(key)).status, 404);
    assert.equal(GET(new Request('http://127.0.0.1/evidence?record=P&record=M')).status,404);
  });
  for (const {key,response} of replies) {
    const raw = await response.text();
    assert.doesNotMatch(raw, /\/home\/karol|\/workspace\/|\/tmp\/|BEGIN PRIVATE KEY|lease_[0-9a-f]{12,}/i);
    if (key !== 'index') {
      const entry = records.index.record_index.find(r => r.record === key);
      assert.ok(entry);
      assert.equal(createHash('sha256').update(raw).digest('hex'), entry.sha256_utf8_compact_json);
    }
  }
  assert.equal(records.P.measured.required_artifact.bytes, 21);
  assert.equal(createHash('sha256').update(records.P.measured.required_artifact.utf8_content).digest('hex'), records.P.measured.required_artifact.sha256);
  assert.equal(records.M.measured.required_artifact.sha256,null);
  assert.equal(records.I.measured.guard,true);
  assert.equal(records.C.measured.guard,true);
  assert.equal(records.I.readout.task_outcome,'FAILED');
  assert.equal(records.C.readout.task_outcome,'FAILED');
  assert.equal(records.Q.measured.duplicate_poll.first_task_leases,1);
  assert.equal(records.Q.measured.duplicate_poll.first_cancel_leases,1);
});

test('Diagrams use the recorded P/M and all twelve case outcomes', () => {
  withEnvironment('development','1', () => {
    const html = renderToStaticMarkup(<PreviewPage />);
    assert.equal((html.match(/data-research-figure=/g) ?? []).length, 2);
    const diagram = html.match(/<figure\b[^>]*data-research-figure="decision-flow"[^>]*>[\s\S]*?<\/figure>/)![0];
    assert.match(diagram, /data-flow-case="P" data-guard="true" data-queue="completed" data-integrity="PASS" data-task="SUCCEEDED"/);
    assert.match(diagram, /data-flow-case="M" data-guard="false" data-queue="failed" data-integrity="PASS" data-task="FAILED"/);
    assert.match(diagram, /File presence and the declared file list changed together/);
    assert.ok(html.indexOf('data-research-figure="decision-flow"') < html.indexOf('The experiment</h2>'));
    const matrix = html.match(/<figure\b[^>]*data-research-figure="case-matrix"[^>]*>[\s\S]*?<\/figure>/)![0];
    const rows = [...matrix.matchAll(/<tr\b[^>]*data-evidence-case="([A-Z])"[^>]*>([\s\S]*?)<\/tr>/g)];
    assert.equal(rows.length, 12);
    for (const [, key, row] of rows) {
      const actual = records[key as keyof typeof records];
      assert.ok('measured' in actual && 'readout' in actual);
      const measured = actual.measured;
      const expected = ['broker_success' in measured ? measured.broker_success ? 'Success' : 'FAIL' : 'N/A', 'guard' in measured ? measured.guard ? 'PASS' : 'FAIL' : 'N/A', actual.readout.case_integrity, actual.readout.task_outcome, actual.behavioral_prediction];
      assert.deepEqual([...row.matchAll(/data-value="([^"]+)"/g)].map(m=>m[1]),expected,key);
      assert.ok(row.includes('?record='+key));
      assert.equal(row.includes('data-trust="untrusted"'), ['T','U','K'].includes(key));
    }
    assert.match(matrix,/Displayed task success is not trusted when integrity fails/);
  });
});
