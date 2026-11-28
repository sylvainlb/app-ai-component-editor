// <ai-component-editor> — the AI component editor as a mountable web component of the HOST
// app (app-supervision / Orbit shell), like <app-store> or <cmp-editor>. No server of its own,
// no own persistence: all data lives in the fap-ldp server (published components in the
// /components/ container, model registry in /ai_models/, sources in published containers);
// only the draft + test sample stay in localStorage (appendix D).
//
// Host integration (see docs/integration-app-hote.md):
//   orbit.json  → route { name: "ai-editor", path: "/ai-editor", roles: ["manager"], components: ["ai-component-editor"] }
//                 + components map "ai-component-editor": "@facis/app-ai-component-editor/dist/ai-component-editor.js"
//   app.features → seed row slug 'ai-component-editor' (sql/140_seed_ai_component_editor.sql)
// Props: base (API origin, default same-origin), token (Bearer, default localStorage key).
// Dev standalone: index.html mounts the same tag with ?base=…&lang=…
import { createI18n } from './i18n.js';
import { createApi } from './api.js';
import { draftFromComponent } from './lib/component.js';
import { saveDraft } from './lib/draft.js';
import './components/wizard.js';
import './components/drafts-view.js';
import './components/published-view.js';

export class AiComponentEditor extends HTMLElement {
  static get observedAttributes() { return ['base', 'token', 'lang']; }

  connectedCallback() {
    const params = new URLSearchParams(location.search);
    this.lang = this.getAttribute('lang') || params.get('lang') || 'en';
    this.i18n = createI18n(this.lang);
    this.base = this.getAttribute('base') || params.get('base') || location.origin + '/';
    this.token = this.getAttribute('token')
      || localStorage.getItem('app-ai-component-editor:token')
      || localStorage.getItem('app-model-editor:token')   // same dev channel as the model editor
      || '';
    this.api = createApi({ base: this.base, token: this.token });
    this.view = 'new'; // internal nav — the host router owns location.hash
    this.render();
    // F7.3 / C8 — deep link from the "My apps" hub: /ai-editor?component=<iri>
    // reopens a PUBLISHED AI component as a derived draft (new test sample required,
    // appendix D); the published version is never edited in place.
    const compIri = params.get('component');
    if (compIri) this._reopenPublished(compIri);
  }

  async _reopenPublished(iri) {
    try {
      const body = await this.api.getComponent(iri);
      const doc = body?.document ?? body; // envelope /components/<slug> { slug, sri, document }
      saveDraft('current', draftFromComponent({ ...doc, '@id': body?.['@id'] ?? iri }));
      this.view = 'new';
      this.render();
    } catch (e) {
      this.render();
      const main = this.querySelector('main');
      if (main) main.insertAdjacentHTML('afterbegin', `<pre class="error">Cannot reopen ${iri}: ${e?.message ?? e}</pre>`);
    }
  }

  attributeChangedCallback(name, _old, val) {
    if (name === 'base' && val && this.api) { this.base = val; this.api = createApi({ base: val, token: this.token }); }
    if (name === 'token' && val) { this.token = val; this.api = createApi({ base: this.base, token: val }); }
    if (name === 'lang' && val) { this.i18n = createI18n(val); this.render(); }
  }

  render() {
    const t = this.i18n.t.bind(this.i18n);
    this.innerHTML = `
      <header class="ai-editor-head">
        <h1>${t('app.title')}</h1>
        <nav>
          <button data-v="new" class="${this.view === 'new' ? 'on' : ''}">${t('app.new')}</button>
          <button data-v="drafts" class="${this.view === 'drafts' ? 'on' : ''}">${t('app.drafts')}</button>
          <button data-v="published" class="${this.view === 'published' ? 'on' : ''}">${t('app.published')}</button>
        </nav>
      </header>
      <main></main>`;
    this.querySelectorAll('nav button').forEach(b => b.onclick = () => { this.view = b.dataset.v; this.render(); });
    const main = this.querySelector('main');
    if (this.view === 'drafts') {
      main.appendChild(Object.assign(document.createElement('drafts-view'), { api: this.api, i18n: this.i18n }));
    } else if (this.view === 'published') {
      main.appendChild(Object.assign(document.createElement('published-view'), { api: this.api, i18n: this.i18n }));
    } else {
      main.appendChild(Object.assign(document.createElement('ai-wizard'), { api: this.api, i18n: this.i18n }));
    }
  }
}

customElements.define('ai-component-editor', AiComponentEditor);
