// TCK — validateur du document cmp:AiComponent (annexe A rev 5) : miroirs des cas Python.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDraft, buildComponent, validateComponent, revisionKind } from '../src/lib/component.js';

const BASE = {
  '@context': { cmp: 'https://exemple.atelier/ns/component#', app: 'https://pod/ns/app/interventions#' },
  '@type': 'cmp:AiComponent',
  'cmp:label': { en: 'X' },
  'cmp:package': 'https://pod/apps/atelier/meta',
  'cmp:contract': 'https://pod/apps/atelier/shapes',
  'cmp:source': 'https://pod/apps/atelier/interventions/',
  'cmp:model': 'ollama://mistral-small',
  'cmp:promptTemplate': 'Sum {{app:report}}',
  'cmp:cardinality': 'cmp:perResource',
  'cmp:outputMode': 'cmp:text',
  'cmp:outputField': 'app:summary',
  'cmp:provenanceFields': Object.fromEntries(
    ['cmp:modelField', 'cmp:componentField', 'cmp:promptVersionField', 'cmp:runDateField', 'cmp:localeField']
      .map(k => [k, 'app:p_' + k])),
  'cmp:promptVersion': '1.0'
};

test('texte × perResource valide', () => {
  assert.equal(validateComponent({ ...BASE }).ok, true);
});

test('sans core ni package -> rejet (rev 5)', () => {
  const d = { ...BASE }; delete d['cmp:package'];
  assert.equal(validateComponent(d).ok, false);
});

test('core=true + package -> rejet ; core=false + package -> ok ; core seul -> ok', () => {
  assert.equal(validateComponent({ ...BASE, 'cmp:core': true }).ok, false);
  assert.equal(validateComponent({ ...BASE, 'cmp:core': false }).ok, true);
  const d = { ...BASE, 'cmp:core': true }; delete d['cmp:package'];
  assert.equal(validateComponent(d).ok, true);
});

test('texte × perResource interdit toute cible', () => {
  for (const [k, v] of [['cmp:outputTarget', 'https://pod/x/'], ['cmp:outputContract', 'https://pod/x'], ['cmp:outputPackage', 'https://pod/m'], ['cmp:outputCore', true]]) {
    assert.equal(validateComponent({ ...BASE, [k]: v }).ok, false, k);
  }
});

test('texte × perContainer exige cible + épinglage, exclusif', () => {
  const base = { ...BASE, 'cmp:cardinality': 'cmp:perContainer' };
  assert.equal(validateComponent(base).ok, false);
  assert.equal(validateComponent({ ...base, 'cmp:outputTarget': 'https://pod/s/' }).ok, false);
  assert.equal(validateComponent({ ...base, 'cmp:outputTarget': 'https://pod/s/', 'cmp:outputContract': 'https://pod/s' }).ok, false);
  assert.equal(validateComponent({ ...base, 'cmp:outputTarget': 'https://pod/s/', 'cmp:outputContract': 'https://pod/s', 'cmp:outputPackage': 'https://pod/m' }).ok, true);
  assert.equal(validateComponent({ ...base, 'cmp:outputTarget': 'https://pod/s/', 'cmp:outputContract': 'https://pod/s', 'cmp:outputCore': true, 'cmp:outputPackage': 'https://pod/m' }).ok, false);
});

test('structured exige cible + épinglage, interdit outputField', () => {
  const base = { ...BASE, 'cmp:outputMode': 'cmp:structured', 'cmp:outputTarget': 'https://pod/s/', 'cmp:outputContract': 'https://pod/s', 'cmp:outputPackage': 'https://pod/m' };
  assert.equal(validateComponent(base).ok, false); // outputField encore là
  const d = { ...base }; delete d['cmp:outputField'];
  assert.equal(validateComponent(d).ok, true);
});

test('paramètres bornés et fermés (R1.6)', () => {
  assert.equal(validateComponent({ ...BASE, 'cmp:parameters': { temperature: 3 } }).ok, false);
  assert.equal(validateComponent({ ...BASE, 'cmp:parameters': { temperature: 0.2, presencePenalty: 1 } }).ok, false);
  assert.equal(validateComponent({ ...BASE, 'cmp:parameters': { temperature: 0.2, maxOutputLength: 500, maxRetries: 2 } }).ok, true);
});

test('champ inconnu rejeté (additionalProperties false)', () => {
  assert.equal(validateComponent({ ...BASE, 'cmp:extra': 1 }).ok, false);
});

test('buildComponent depuis un brouillon wizard produit un document valide', () => {
  const draft = newDraft();
  draft.label = 'Maintenance summary';
  draft.source = { kind: 'package', slug: 'atelier', package: 'https://pod/apps/atelier/meta', contract: 'https://pod/apps/atelier/shapes', tableNs: 'https://pod/ns/app/store_atelier_interventions#' };
  draft.container = 'https://pod/apps/atelier/interventions/';
  draft.model = 'ollama://mistral-small';
  draft.promptTemplate = 'Summarize: {{app:report}}';
  draft.outputMode = 'cmp:text';
  draft.outputField = 'app:summary';
  const doc = buildComponent(draft);
  assert.equal(validateComponent(doc).ok, true, JSON.stringify(validateComponent(doc).errors));
  assert.equal(doc['cmp:package'], 'https://pod/apps/atelier/meta');
});

test('revisionKind F7.3 : prompt/modèle/source = MAJEUR, sinon MINOR', () => {
  const a = { ...BASE };
  assert.equal(revisionKind(a, { ...BASE, 'cmp:promptTemplate': 'autre' }), 'MAJOR');
  assert.equal(revisionKind(a, { ...BASE, 'cmp:model': 'ollama://autre' }), 'MAJOR');
  assert.equal(revisionKind(a, { ...BASE, 'cmp:package': 'https://pod/apps/autre/meta' }), 'MAJOR');
  assert.equal(revisionKind(a, { ...BASE, 'cmp:promptVersion': '1.1' }), 'MINOR');
  assert.equal(revisionKind(null, BASE), 'MAJOR');
});
