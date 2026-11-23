// component.js — document cmp:AiComponent : build + validation (annexe A de la spec,
// schéma JSON 2020-12 traduit à la main, sans dépendance). Validation structurelle
// uniquement ; les contrôles sémantiques (placeholders, contrats, provenance) sont
// faits à la publication par lecture des contrats (F7.1).

export const CMP = 'https://exemple.atelier/ns/component#';

const REQUIRED = ['@type', 'cmp:label', 'cmp:contract', 'cmp:source', 'cmp:model',
  'cmp:promptTemplate', 'cmp:cardinality', 'cmp:outputMode', 'cmp:provenanceFields',
  'cmp:promptVersion'];

const TOP_PROPS = new Set(['@context', ...REQUIRED, 'cmp:core', 'cmp:package', 'cmp:outputCore',
  'cmp:outputPackage', 'cmp:outputContract', 'cmp:outputTarget', 'cmp:outputField',
  'cmp:parameters']);

const PROV_FIELDS = ['cmp:modelField', 'cmp:componentField', 'cmp:promptVersionField',
  'cmp:runDateField', 'cmp:localeField'];

const MODEL_RE = /^[a-z][a-z0-9+.-]*:\/\/[a-zA-Z0-9._/-]+$/;
const VERSION_RE = /^[0-9]+(\.[0-9]+){0,2}$/;

export function newDraft() {
  return {
    label: '',
    source: null,            // { kind: 'core' } | { kind: 'package', slug, package, contract }
    container: '',           // conteneur source
    model: '',               // name du registre
    promptTemplate: '',
    cardinality: 'cmp:perResource',
    outputMode: 'cmp:text',
    outputField: '',
    outputSource: null,      // { core: true } | { package, contract } pour la cible
    outputTarget: '',
    provenanceFields: { ...Object.fromEntries(PROV_FIELDS.map(f => [f, 'app:provenance_' + f.replace('cmp:', '')])) },
    parameters: { temperature: 0.2, maxOutputLength: undefined, maxRetries: 2 },
    promptVersion: '1.0',
    testSample: null         // annexe D : lot d'essai local { source, ranAt, conform: bool }
  };
}

export function buildComponent(draft) {
  const ctx = { cmp: CMP };
  const doc = {
    '@context': ctx,
    '@type': 'cmp:AiComponent',
    'cmp:label': { en: draft.label || 'Untitled AI component' },
  };
  if (draft.source?.kind === 'core') doc['cmp:core'] = true;
  else if (draft.source?.kind === 'package') {
    doc['cmp:package'] = draft.source.package;
    ctx.app = draft.source.tableNs; // préfixe de la table source (ns/app/...#)
  } else if (draft.source?.tableNs) ctx.app = draft.source.tableNs;
  doc['cmp:contract'] = draft.source?.contract || '';
  doc['cmp:source'] = draft.container;
  doc['cmp:model'] = draft.model;
  doc['cmp:promptTemplate'] = draft.promptTemplate;
  doc['cmp:cardinality'] = draft.cardinality;
  doc['cmp:outputMode'] = draft.outputMode;
  doc['cmp:provenanceFields'] = { ...draft.provenanceFields };
  doc['cmp:parameters'] = {};
  if (draft.parameters.temperature !== undefined) doc['cmp:parameters'].temperature = draft.parameters.temperature;
  if (draft.parameters.maxOutputLength !== undefined) doc['cmp:parameters'].maxOutputLength = draft.parameters.maxOutputLength;
  if (draft.parameters.maxRetries !== undefined) doc['cmp:parameters'].maxRetries = draft.parameters.maxRetries;
  doc['cmp:promptVersion'] = draft.promptVersion;
  if (draft.outputMode === 'cmp:text') {
    doc['cmp:outputField'] = draft.outputField;
    if (draft.cardinality === 'cmp:perContainer') {
      doc['cmp:outputTarget'] = draft.outputTarget;
      doc['cmp:outputContract'] = draft.outputSource?.contract || '';
      if (draft.outputSource?.core) doc['cmp:outputCore'] = true;
      else doc['cmp:outputPackage'] = draft.outputSource?.package || '';
    }
  } else {
    doc['cmp:outputTarget'] = draft.outputTarget;
    doc['cmp:outputContract'] = draft.outputSource?.contract || '';
    if (draft.outputSource?.core) doc['cmp:outputCore'] = true;
    else doc['cmp:outputPackage'] = draft.outputSource?.package || '';
  }
  return doc;
}

export function validateComponent(doc) {
  const errors = [];
  const err = (path, message) => errors.push({ path, message });
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    return { ok: false, errors: [{ path: '', message: 'document must be an object' }] };
  }
  for (const k of Object.keys(doc)) if (!TOP_PROPS.has(k)) err(k, 'additional property not allowed');
  if (doc['@type'] !== 'cmp:AiComponent') err('@type', 'must be cmp:AiComponent');
  const ctx = doc['@context'];
  if (typeof ctx !== 'object' || ctx === null || ctx.cmp !== CMP) err('@context.cmp', 'must be ' + CMP);
  else for (const k of Object.keys(ctx)) if (k !== 'cmp' && k !== 'app') err('@context.' + k, 'additional property not allowed');
  const label = doc['cmp:label'];
  if (typeof label !== 'object' || label === null || typeof label.en !== 'string') err('cmp:label.en', 'required (pivot)');
  else for (const k of Object.keys(label)) if (typeof label[k] !== 'string') err('cmp:label.' + k, 'must be string');
  for (const k of REQUIRED) if (doc[k] === undefined) err(k, 'required');
  for (const k of ['cmp:contract', 'cmp:source', 'cmp:package', 'cmp:outputContract', 'cmp:outputTarget'])
    if (doc[k] !== undefined && !/^https?:\/\//.test(doc[k])) err(k, 'must be an URI');
  if (doc['cmp:model'] !== undefined && !MODEL_RE.test(doc['cmp:model'])) err('cmp:model', 'must be <scheme>://<name>');
  if (doc['cmp:promptTemplate'] !== undefined && (typeof doc['cmp:promptTemplate'] !== 'string' || !doc['cmp:promptTemplate'])) err('cmp:promptTemplate', 'non-empty string required');
  if (doc['cmp:cardinality'] !== undefined && !['cmp:perResource', 'cmp:perContainer'].includes(doc['cmp:cardinality'])) err('cmp:cardinality', 'enum');
  if (doc['cmp:outputMode'] !== undefined && !['cmp:text', 'cmp:structured'].includes(doc['cmp:outputMode'])) err('cmp:outputMode', 'enum');
  if (doc['cmp:promptVersion'] !== undefined && !VERSION_RE.test(doc['cmp:promptVersion'])) err('cmp:promptVersion', 'pattern x[.y[.z]]');
  if (doc['cmp:core'] !== undefined && typeof doc['cmp:core'] !== 'boolean') err('cmp:core', 'boolean');
  if (doc['cmp:outputCore'] !== undefined && typeof doc['cmp:outputCore'] !== 'boolean') err('cmp:outputCore', 'boolean');
  // source de modèle : au moins un de core/package, exclusif si core=true (annexe A rev 5)
  if (doc['cmp:core'] === undefined && doc['cmp:package'] === undefined) err('cmp:core|cmp:package', 'one required');
  if (doc['cmp:core'] === true && doc['cmp:package'] !== undefined) err('cmp:package', 'forbidden when cmp:core=true');
  if (doc['cmp:core'] === false && doc['cmp:package'] === undefined) err('cmp:package', 'required when cmp:core=false');
  // provenanceFields fermé
  const pf = doc['cmp:provenanceFields'];
  if (typeof pf !== 'object' || pf === null) err('cmp:provenanceFields', 'object required');
  else {
    for (const k of Object.keys(pf)) if (!PROV_FIELDS.includes(k)) err('cmp:provenanceFields.' + k, 'additional property not allowed');
    for (const k of PROV_FIELDS) if (typeof pf[k] !== 'string' || !pf[k]) err('cmp:provenanceFields.' + k, 'required');
  }
  // paramètres bornés et fermés (R1.6)
  const p = doc['cmp:parameters'];
  if (p !== undefined) {
    if (typeof p !== 'object' || p === null) err('cmp:parameters', 'object');
    else {
      for (const k of Object.keys(p)) if (!['temperature', 'maxOutputLength', 'maxRetries'].includes(k)) err('cmp:parameters.' + k, 'not allowed (R1.6)');
      if (p.temperature !== undefined && (typeof p.temperature !== 'number' || p.temperature < 0 || p.temperature > 2)) err('cmp:parameters.temperature', '0..2');
      if (p.maxOutputLength !== undefined && (!Number.isInteger(p.maxOutputLength) || p.maxOutputLength < 1)) err('cmp:parameters.maxOutputLength', 'int >= 1');
      if (p.maxRetries !== undefined && (!Number.isInteger(p.maxRetries) || p.maxRetries < 0 || p.maxRetries > 5)) err('cmp:parameters.maxRetries', 'int 0..5');
    }
  }
  // conditionnels mode × cardinalité (annexe A)
  const mode = doc['cmp:outputMode'], card = doc['cmp:cardinality'];
  if (mode === 'cmp:text') {
    if (doc['cmp:outputField'] === undefined) err('cmp:outputField', 'required when outputMode=text (R1.9)');
    if (card === 'cmp:perResource') {
      for (const k of ['cmp:outputTarget', 'cmp:outputPackage', 'cmp:outputContract', 'cmp:outputCore'])
        if (doc[k] !== undefined) err(k, 'forbidden in text × perResource (R1.9)');
    } else if (card === 'cmp:perContainer') {
      for (const k of ['cmp:outputTarget', 'cmp:outputContract']) if (doc[k] === undefined) err(k, 'required in text × perContainer');
      if (doc['cmp:outputPackage'] === undefined && doc['cmp:outputCore'] !== true) err('cmp:outputPackage|cmp:outputCore', 'one required (épinglage)');
      if (doc['cmp:outputCore'] === true && doc['cmp:outputPackage'] !== undefined) err('cmp:outputPackage', 'exclusive with cmp:outputCore=true');
    }
  } else if (mode === 'cmp:structured') {
    for (const k of ['cmp:outputTarget', 'cmp:outputContract']) if (doc[k] === undefined) err(k, 'required in structured (R1.3)');
    if (doc['cmp:outputPackage'] === undefined && doc['cmp:outputCore'] !== true) err('cmp:outputPackage|cmp:outputCore', 'one required (épinglage)');
    if (doc['cmp:outputCore'] === true && doc['cmp:outputPackage'] !== undefined) err('cmp:outputPackage', 'exclusive with cmp:outputCore=true');
    if (doc['cmp:outputField'] !== undefined) err('cmp:outputField', 'forbidden in structured');
  }
  return { ok: errors.length === 0, errors };
}

// F7.3 / C8 — inverse de buildComponent : dérive un BROUILLON d'un composant IA publié
// (deep link /ai-editor?component=<iri>, entrée du hub « Mes apps »). Le lot d'essai
// n'est PAS repris (annexe D) : toute révision exige un nouveau lot exécuté avant
// publication. `derivedFrom` épingle la version révisée (jamais écrasée en place).
export function draftFromComponent(doc) {
  const d = newDraft();
  d.label = doc['cmp:label']?.en ?? '';
  const tableNs = doc['@context']?.app ?? '';
  if (doc['cmp:core']) d.source = { kind: 'core', contract: doc['cmp:contract'] ?? '', tableNs };
  else if (doc['cmp:package']) {
    const pkg = doc['cmp:package'];
    d.source = { kind: 'package', package: pkg, slug: pkg.replace(/\/meta\/?$/, '').split('/').pop(), contract: doc['cmp:contract'] ?? '', tableNs };
  }
  d.container = doc['cmp:source'] ?? '';
  d.model = doc['cmp:model'] ?? '';
  d.promptTemplate = doc['cmp:promptTemplate'] ?? '';
  d.cardinality = doc['cmp:cardinality'] ?? 'cmp:perResource';
  d.outputMode = doc['cmp:outputMode'] ?? 'cmp:text';
  d.outputField = doc['cmp:outputField'] ?? '';
  d.outputTarget = doc['cmp:outputTarget'] ?? '';
  if (doc['cmp:outputCore']) d.outputSource = { core: true, contract: doc['cmp:outputContract'] ?? '' };
  else if (doc['cmp:outputPackage']) d.outputSource = { package: doc['cmp:outputPackage'], contract: doc['cmp:outputContract'] ?? '' };
  d.provenanceFields = { ...d.provenanceFields, ...(doc['cmp:provenanceFields'] ?? {}) };
  d.parameters = { ...d.parameters, ...(doc['cmp:parameters'] ?? {}) };
  d.promptVersion = doc['cmp:promptVersion'] ?? '1.0';
  d.testSample = null; // annexe D : nouveau lot d'essai requis avant republication
  d.derivedFrom = doc['@id'] ?? null;
  return d;
}

// F7.3 : changement de prompt, de modèle ou de source de modèle = MAJEUR
export function revisionKind(oldDoc, newDoc) {
  if (!oldDoc) return 'MAJOR';
  const major = oldDoc['cmp:promptTemplate'] !== newDoc['cmp:promptTemplate']
    || oldDoc['cmp:model'] !== newDoc['cmp:model']
    || oldDoc['cmp:package'] !== newDoc['cmp:package']
    || oldDoc['cmp:core'] !== newDoc['cmp:core'];
  return major ? 'MAJOR' : 'MINOR';
}
