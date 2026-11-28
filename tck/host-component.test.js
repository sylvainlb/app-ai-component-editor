// TCK — host app integration: <ai-component-editor> is a mountable component (not a
// standalone server). Data in fap-ldp (injectable base), draft in localStorage (appendix D),
// internal nav (the host router owns location.hash).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('mountable component in the host app: registration, base/token props, internal nav, API to the fap-ldp pod', async () => {
  const window = new Window();
  const FORCE = new Set(['Event', 'CustomEvent', 'HTMLElement', 'customElements', 'document', 'location', 'localStorage', 'navigator']);
  for (const k of Object.getOwnPropertyNames(window)) {
    if ((FORCE.has(k) || globalThis[k] === undefined) && window[k] !== undefined) {
      try { Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true }); } catch { /* ro */ }
    }
  }
  globalThis.window = window;
  window.localStorage.setItem('app-ai-component-editor:token', 'TOK');

  await import('../src/ai-component-editor.js');
  assert.ok(window.customElements.get('ai-component-editor'), 'custom element registered');

  const calls = [];
  const fetchImpl = async (url) => { calls.push(url); return { ok: true, json: async () => ({ sources: [], models: [] }) }; };

  const el = window.document.createElement('ai-component-editor');
  el.setAttribute('base', 'https://pod.test/');
  window.document.body.appendChild(el);
  await new Promise(r => setTimeout(r, 10));

  // base injected by the host -> API to the fap-ldp pod
  assert.equal(el.base, 'https://pod.test/');
  el.api = (await import('../src/api.js')).createApi({ base: el.base, token: 'TOK', fetchImpl });
  el.querySelector('ai-wizard').api = el.api;
  await el.querySelector('ai-wizard').loadData();
  assert.ok(calls.includes('https://pod.test/shapes/'), 'source index read on the fap-ldp pod');
  assert.ok(calls.includes('https://pod.test/ai/models'), 'registry read via the pod /ai/* route');

  // internal nav (3 views) without touching location.hash (owned by the host Orbit router)
  const navButtons = el.querySelectorAll('nav button');
  assert.equal(navButtons.length, 3);
  assert.equal(window.location.hash, '', 'the hash belongs to the host router');
  assert.ok(el.querySelector('ai-wizard'), 'new-component view mounted by default');
  navButtons[2].click();
  await new Promise(r => setTimeout(r, 10));
  assert.ok(el.querySelector('published-view'), 'published view mounted');
});
