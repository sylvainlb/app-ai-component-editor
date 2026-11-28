// prompt.js — parameterized template (R1.1): {{prefix:prop}} placeholders, click-to-insert
// of source shape properties, instantiated preview.
const RE = /\{\{\s*([A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+)\s*\}\}/g;

export function extractPlaceholders(template) {
  return [...template.matchAll(RE)].map(m => m[1]);
}

export function placeholderIri(context, prefixed) {
  const [prefix, local] = prefixed.split(':');
  if (!context[prefix]) throw new Error(`prefix ${prefix} missing from @context`);
  return context[prefix] + local;
}

// list of the properties of a JSON-LD contract (inline sh:path, as served by ext/shacl)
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
    try { iri = placeholderIri(context, ph); } catch { bad.push(ph + ' (unknown prefix)'); continue; }
    if (!contractProps.includes(iri)) bad.push(`${ph} (${iri})`);
  }
  return bad; // R1.1: empty = OK
}

// inserts a placeholder at the caret position (or at the end)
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
