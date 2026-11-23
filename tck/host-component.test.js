// TCK — intégration app hôte : <ai-component-editor> est un composant montable (pas un serveur
// à part). Données dans fap-ldp (base injectable), brouillon en localStorage (annexe D),
// nav interne (le routeur de l'hôte garde location.hash).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('composant montable dans l\'app hôte : enregistrement, props base/token, nav interne, API vers le pod fap-ldp', async () => {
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
  assert.ok(window.customElements.get('ai-component-editor'), 'custom element enregistré');

  const calls = [];
  const fetchImpl = async (url) => { calls.push(url); return { ok: true, json: async () => ({ sources: [], models: [] }) }; };

  const el = window.document.createElement('ai-component-editor');
  el.setAttribute('base', 'https://pod.test/');
  window.document.body.appendChild(el);
  await new Promise(r => setTimeout(r, 10));

  // base injectée par l'hôte -> API vers le pod fap-ldp
  assert.equal(el.base, 'https://pod.test/');
  el.api = (await import('../src/api.js')).createApi({ base: el.base, token: 'TOK', fetchImpl });
  el.querySelector('ai-wizard').api = el.api;
  await el.querySelector('ai-wizard').loadData();
  assert.ok(calls.includes('https://pod.test/shapes/'), 'index des sources lu sur le pod fap-ldp');
  assert.ok(calls.includes('https://pod.test/ai/models'), 'registre lu via la route /ai/* du pod');

  // nav interne (3 vues) sans toucher à location.hash (réservé au routeur Orbit de l'hôte)
  const navButtons = el.querySelectorAll('nav button');
  assert.equal(navButtons.length, 3);
  assert.equal(window.location.hash, '', 'le hash appartient au routeur hôte');
  assert.ok(el.querySelector('ai-wizard'), 'vue nouveau composant montée par défaut');
  navButtons[2].click();
  await new Promise(r => setTimeout(r, 10));
  assert.ok(el.querySelector('published-view'), 'vue publiés montée');
});
