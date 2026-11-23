// prompt.js — template paramétré (R1.1) : placeholders {{prefix:prop}}, insertion par
// clic des propriétés de la shape source, prévisualisation instanciée.
const RE = /\{\{\s*([A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+)\s*\}\}/g;

export function extractPlaceholders(template) {
  return [...template.matchAll(RE)].map(m => m[1]);
}

export function placeholderIri(context, prefixed) {
  const [prefix, local] = prefixed.split(':');
  if (!context[prefix]) throw new Error(`prefix ${prefix} absent du @context`);
  return context[prefix] + local;
}

// liste des propriétés d'un contrat JSON-LD (sh:path inline, comme servi par ext/shacl)
export function contractProperties(contractDoc) {
  const props = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    const path = node['sh:path'] ?? node['http://www.w3.org/ns/shacl#path'];
    const iri = typeof path === 'object' ? path?.['@id'] : path;
    if (typeof iri === 'string') props.push(iri);
    for (const sub of node['sh:property'] ?? []) walk(sub);
  };
  for (const n of contractDoc['@graph'] ?? [contractDoc]) walk(n);
  return props;
}

export function validatePlaceholders(template, context, contractProps) {
  const bad = [];
  for (const ph of extractPlaceholders(template)) {
    let iri;
    try { iri = placeholderIri(context, ph); } catch { bad.push(ph + ' (prefix inconnu)'); continue; }
    if (!contractProps.includes(iri)) bad.push(`${ph} (${iri})`);
  }
  return bad; // R1.1 : vide = OK
}

// insère un placeholder à la position du curseur (ou à la fin)
export function insertPlaceholder(template, propPrefixed, caretPos = null) {
  const ph = `{{${propPrefixed}}}`;
  if (caretPos === null || caretPos === undefined) return template + ph;
  return template.slice(0, caretPos) + ph + template.slice(caretPos);
}

export function renderPreview(template, context, values) {
  return template.replace(RE, (_, ph) => {
    const iri = placeholderIri(context, ph);
    const v = values[iri];
    if (v === undefined) return `{{${ph}}}`;
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
  });
}
