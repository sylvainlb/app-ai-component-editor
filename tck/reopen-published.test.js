// TCK — F7.3/C8 deep link : /ai-editor?component=<iri> (hub « Mes apps » /my-apps)
// rouvre un composant IA PUBLIÉ comme brouillon dérivé : derivedFrom épinglé,
// lot d'essai NON repris (annexe D : nouveau lot requis avant republication),
// et buildComponent(draft) reboucle sur un document valide (annexe A).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { newDraft, buildComponent, validateComponent, draftFromComponent } from '../src/lib/component.js';
import { loadDraft } from '../src/lib/draft.js';

const PUBLISHED = {
  '@context': { cmp: 'https://exemple.atelier/ns/component#', app: 'https://pod.test/ns/app/store_atelier_interventions#' },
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

test('draftFromComponent : inverse de buildComponent, testSample vidé, derivedFrom épinglé', () => {
  const draft = draftFromComponent({ ...PUBLISHED, '@id': ENVELOPE['@id'] });
  assert.equal(draft.label, 'Maintenance summary');
  assert.equal(draft.source.kind, 'package');
  assert.equal(draft.source.slug, 'atelier');
  assert.equal(draft.container, 'https://pod.test/apps/atelier/interventions/');
  assert.equal(draft.model, 'ollama://mistral-small');
  assert.equal(draft.promptVersion, '1.2');
  assert.equal(draft.testSample, null, 'annexe D : nouveau lot requis (C8)');
  assert.equal(draft.derivedFrom, ENVELOPE['@id'], 'version révisée épinglée, jamais écrasée');
  // rebouclage : le brouillon dérivé reconstruit un document valide et équivalent
  const rebuilt = buildComponent(draft);
  assert.equal(validateComponent(rebuilt).ok, true, JSON.stringify(validateComponent(rebuilt).errors));
  assert.equal(rebuilt['cmp:promptTemplate'], PUBLISHED['cmp:promptTemplate']);
  assert.equal(rebuilt['cmp:model'], PUBLISHED['cmp:model']);
});

test('host : /ai-editor?component=<iri> charge l\'enveloppe /components/<slug> et dérive le brouillon courant', async () => {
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
  // createApi retombe sur fetch global si pas de fetchImpl : on le mock AVANT le montage
  globalThis.fetch = fetchImpl;
  window.fetch = fetchImpl;
  const el = window.document.createElement('ai-component-editor');
  el.setAttribute('base', 'https://pod.test/');
  window.document.body.appendChild(el);
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(calls.includes('https://pod.test/components/maintenance-summary'), 'composant publié lu via le conteneur /components/');
  const current = loadDraft('current');
  assert.ok(current, 'brouillon courant dérivé');
  assert.equal(current.derivedFrom, ENVELOPE['@id']);
  assert.equal(current.testSample, null);
  assert.equal(current.promptVersion, '1.2');
  assert.ok(el.querySelector('ai-wizard'), 'le wizard s\'ouvre sur le brouillon dérivé (view=new)');
});
