// TCK — F7.3/C8 deep link: /ai-editor?component=<iri> ("My apps" hub /my-apps)
// reopens a PUBLISHED AI component as a derived draft: derivedFrom pinned,
// test sample NOT carried over (appendix D: new sample required before republication),
// and buildComponent(draft) loops back to a valid document (appendix A).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { newDraft, buildComponent, validateComponent, draftFromComponent } from '../src/lib/component.js';
import { loadDraft } from '../src/lib/draft.js';

const PUBLISHED = {
  '@context': { cmp: 'https://example.workshop/ns/component#', app: 'https://pod.test/ns/app/store_atelier_interventions#' },
  '@type': 'cmp:AiComponent',
  'cmp:label': { en: 'Maintenance summary' },
  'cmp:package': 'https://pod.test/apps/atelier/meta',
  'cmp:contract': 'https://pod.test/apps/atelier/shapes',
  'cmp:source': 'https://pod.test/apps/atelier/interventions/',
  'cmp:model': 'ollama://mistral-small',
  'cmp:promptTemplate': 'Summarize: {{app:report}}',
  'cmp:cardinality': 'cmp:perResource',
  'cmp:outputMode': 'cmp:text',
  'cmp:outputField': 'app:summary',
  'cmp:provenanceFields': {
    'cmp:modelField': 'app:provenance_model', 'cmp:componentField': 'app:provenance_component',
    'cmp:promptVersionField': 'app:provenance_prompt_version', 'cmp:runDateField': 'app:provenance_run_date',
    'cmp:localeField': 'app:provenance_locale',
  },
  'cmp:parameters': { temperature: 0.2, maxRetries: 2 },
  'cmp:promptVersion': '1.2',
};
const ENVELOPE = { '@id': 'https://pod.test/components/maintenance-summary', slug: 'maintenance-summary', sri: 'sha384-x', document: { ...PUBLISHED, '@id': 'https://pod.test/components/maintenance-summary' } };

test('draftFromComponent: inverse of buildComponent, testSample cleared, derivedFrom pinned', () => {
  const draft = draftFromComponent({ ...PUBLISHED, '@id': ENVELOPE['@id'] });
  assert.equal(draft.label, 'Maintenance summary');
  assert.equal(draft.source.kind, 'package');
  assert.equal(draft.source.slug, 'atelier');
  assert.equal(draft.container, 'https://pod.test/apps/atelier/interventions/');
  assert.equal(draft.model, 'ollama://mistral-small');
  assert.equal(draft.promptVersion, '1.2');
  assert.equal(draft.testSample, null, 'appendix D: new sample required (C8)');
  assert.equal(draft.derivedFrom, ENVELOPE['@id'], 'revised version pinned, never overwritten');
  // round trip: the derived draft rebuilds a valid, equivalent document
  const rebuilt = buildComponent(draft);
  assert.equal(validateComponent(rebuilt).ok, true, JSON.stringify(validateComponent(rebuilt).errors));
  assert.equal(rebuilt['cmp:promptTemplate'], PUBLISHED['cmp:promptTemplate']);
  assert.equal(rebuilt['cmp:model'], PUBLISHED['cmp:model']);
});

test('host: /ai-editor?component=<iri> loads the /components/<slug> envelope and derives the current draft', async () => {
  const window = new Window({ url: `https://app.test/ai-editor?component=${encodeURIComponent(ENVELOPE['@id'])}` });
  const FORCE = new Set(['Event', 'CustomEvent', 'HTMLElement', 'customElements', 'document', 'location', 'localStorage', 'navigator']);
  for (const k of Object.getOwnPropertyNames(window)) {
    if ((FORCE.has(k) || globalThis[k] === undefined) && window[k] !== undefined) {
      try { Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true }); } catch { /* ro */ }
    }
  }
  globalThis.window = window;
  window.localStorage.setItem('app-ai-component-editor:token', 'TOK');
  await import('../src/ai-component-editor.js');

  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    if (String(url) === 'https://pod.test/components/maintenance-summary') return { ok: true, json: async () => ENVELOPE };
    return { ok: true, json: async () => ({ sources: [], models: [] }) };
  };
  // createApi falls back to global fetch when no fetchImpl: mock it BEFORE mounting
  globalThis.fetch = fetchImpl;
  window.fetch = fetchImpl;
  const el = window.document.createElement('ai-component-editor');
  el.setAttribute('base', 'https://pod.test/');
  window.document.body.appendChild(el);
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(calls.includes('https://pod.test/components/maintenance-summary'), 'published component read via the /components/ container');
  const current = loadDraft('current');
  assert.ok(current, 'current draft derived');
  assert.equal(current.derivedFrom, ENVELOPE['@id']);
  assert.equal(current.testSample, null);
  assert.equal(current.promptVersion, '1.2');
  assert.ok(el.querySelector('ai-wizard'), 'the wizard opens on the derived draft (view=new)');
});
