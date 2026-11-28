// draft.js — draft + test sample in localStorage (appendix D, rev 4/5): no server
// artifact, explicit JSON export/import (sample included), replayed at each revision (C8).
const PREFIX = 'app-ai-component-editor:draft:';

const _mock = new Map();
function ls() {
  if (typeof localStorage !== 'undefined') return localStorage;
  // test/node: minimal singleton mock
  return {
    getItem: k => _mock.get(k) ?? null,
    setItem: (k, v) => _mock.set(k, String(v)),
    removeItem: k => _mock.delete(k),
    key: i => [..._mock.keys()][i],
    get length() { return _mock.size; }
  };
}

export function saveDraft(id, draft) {
  const payload = { ...draft, id, updatedAt: new Date().toISOString() };
  ls().setItem(PREFIX + id, JSON.stringify(payload));
  return payload;
}

export function loadDraft(id) {
  try { const raw = ls().getItem(PREFIX + id); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export function listDrafts() {
  const out = [];
  const s = ls();
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && k.startsWith(PREFIX)) {
      try { out.push(JSON.parse(s.getItem(k))); } catch { /* unreadable draft ignored */ }
    }
  }
  return out;
}

export function deleteDraft(id) { ls().removeItem(PREFIX + id); }

// appendix D: JSON export/import of the draft, test sample included, explicit action
export function exportDraft(draft) {
  return JSON.stringify({ kind: 'ai-component-draft', version: 1, ...draft }, null, 2);
}

export function importDraft(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (d?.kind !== 'ai-component-draft') throw new Error('not an AI component draft export');
  const { kind, version, ...draft } = d;
  if (!draft.id) draft.id = 'draft-' + Math.random().toString(36).slice(2, 10);
  return draft;
}

// the test sample is replayed at each revision (C8); publication impossible without an
// executed conforming sample (structured) or manually verified one (text) — §4.3
export function canPublish(draft, componentDoc, validation) {
  if (!validation?.ok) return { ok: false, reason: 'component_invalid' };
  const sample = draft.testSample;
  if (!sample || !sample.ranAt) return { ok: false, reason: 'no_test_sample' };
  if (componentDoc['cmp:outputMode'] === 'cmp:structured' && sample.conform !== true)
    return { ok: false, reason: 'test_not_conform' };
  return { ok: true };
}
