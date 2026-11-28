// TCK — prompt (R1.1), local draft + test sample (appendix D), API (injected fetch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPlaceholders, placeholderIri, validatePlaceholders, contractProperties, insertPlaceholder, renderPreview } from '../src/lib/prompt.js';
import { saveDraft, loadDraft, listDrafts, exportDraft, importDraft, canPublish, deleteDraft } from '../src/lib/draft.js';
import { createApi, ApiError } from '../src/api.js';

const CTX = { app: 'https://pod/ns/app/interventions#' };
const CONTRACT = { '@graph': [{ 'sh:property': [{ 'sh:path': { '@id': 'https://pod/ns/app/interventions#report' } }] }] };

test('placeholders: extraction, IRI resolution, contract validation (R1.1)', () => {
  assert.deepEqual(extractPlaceholders('Sum {{app:report}} and {{ app:status }}'), ['app:report', 'app:status']);
  assert.equal(placeholderIri(CTX, 'app:report'), 'https://pod/ns/app/interventions#report');
  const props = contractProperties(CONTRACT);
  assert.deepEqual(validatePlaceholders('{{app:report}}', CTX, props), []);
  assert.equal(validatePlaceholders('{{app:secret}}', CTX, props).length, 1);
  assert.equal(validatePlaceholders('{{xx:report}}', CTX, props).length, 1);
});

test('click insertion + preview', () => {
  assert.equal(insertPlaceholder('Sum ', 'app:report', null), 'Sum {{app:report}}');
  assert.equal(insertPlaceholder('Sum ', 'app:report', 4), 'Sum {{app:report}}');
  assert.equal(renderPreview('Sum {{app:report}}', CTX, { 'https://pod/ns/app/interventions#report': 'abc' }), 'Sum abc');
  assert.equal(renderPreview('Sum {{app:report}}', CTX, {}), 'Sum {{app:report}}');
});

test('localStorage draft + export/import with sample (appendix D)', () => {
  const d = { id: 't1', label: 'X', testSample: { source: 'https://pod/i/1', ranAt: '2026-01-01', conform: true } };
  saveDraft('t1', d);
  assert.equal(loadDraft('t1').label, 'X');
  assert.ok(listDrafts().some(x => x.id === 't1'));
  const json = exportDraft(loadDraft('t1'));
  const back = importDraft(json);
  assert.deepEqual(back.testSample, d.testSample); // sample included in the export
  assert.throws(() => importDraft('{"kind":"other"}'));
  deleteDraft('t1');
  assert.equal(loadDraft('t1'), null);
});

test('canPublish: conforming sample required (structured) — §4.3/C8', () => {
  const doc = { 'cmp:outputMode': 'cmp:structured' };
  assert.equal(canPublish({ testSample: null }, doc, { ok: true }).ok, false);
  assert.equal(canPublish({ testSample: { conform: false } }, doc, { ok: true }).ok, false);
  assert.equal(canPublish({ testSample: { conform: true, ranAt: 'x' } }, doc, { ok: true }).ok, true);
  // text: manual verification accepted
  assert.equal(canPublish({ testSample: { conform: true, ranAt: 'x' } }, { 'cmp:outputMode': 'cmp:text' }, { ok: true }).ok, true);
  // invalid schema blocks
  assert.equal(canPublish({ testSample: { conform: true, ranAt: 'x' } }, doc, { ok: false }).ok, false);
});

test('api: endpoints and {error:{code}} error (appendix C)', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, opts });
    if (url.endsWith('/ai/models')) return { ok: true, json: async () => ({ models: [{ name: 'ollama://x' }] }) };
    if (url.endsWith('/ai/run')) {
      if (opts.body.includes('bad')) return { ok: false, status: 422, json: async () => ({ error: { code: 'component_invalid', message: 'schema' } }) };
      return { ok: true, json: async () => ({ patched: { resource: 'r', field: 'f' } }) };
    }
    if (url.endsWith('/shapes/')) return { ok: true, json: async () => ({ sources: [] }) };
    return { ok: true, json: async () => ({}) };
  };
  const api = createApi({ base: 'https://pod/', token: 'T', fetchImpl });
  const m = await api.models();
  assert.equal(m.models[0].name, 'ollama://x');
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer T');
  const r = await api.runDraft({ ok: 1 }, 'https://pod/i/1', 'fr');
  assert.deepEqual(r, { patched: { resource: 'r', field: 'f' } });
  await assert.rejects(() => api.runDraft({ bad: 1 }, 'x'), (e) => e instanceof ApiError && e.code === 'component_invalid');
  await api.indexSources();
});
