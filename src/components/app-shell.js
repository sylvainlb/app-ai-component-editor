// app-shell.js — hash routing: #/ new wizard, #/drafts, #/published. English pivot UI.
import { createI18n } from '../i18n.js';
import { createApi } from '../api.js';
import './wizard.js';
import './drafts-view.js';
import './published-view.js';

const params = new URLSearchParams(location.search);

export class AppShell extends HTMLElement {
  connectedCallback() {
    this.i18n = createI18n(params.get('lang') || 'en');
    this.api = createApi({
      base: (params.get('base') || location.origin + '/').replace(/\/?$/, '/'),
      token: localStorage.getItem('app-ai-component-editor:token') || ''
    });
    this.render();
    window.addEventListener('hashchange', () => this.render());
  }

  render() {
    const route = location.hash || '#/';
    const t = this.i18n.t.bind(this.i18n);
    this.innerHTML = `
      <header>
        <h1>${t('app.title')}</h1>
        <nav>
          <a href="#/">${t('app.new')}</a>
          <a href="#/drafts">${t('app.drafts')}</a>
          <a href="#/published">${t('app.published')}</a>
        </nav>
      </header>
      <main id="main"></main>`;
    const main = this.querySelector('#main');
    if (route === '#/drafts') {
      main.appendChild(Object.assign(document.createElement('drafts-view'), { api: this.api, i18n: this.i18n }));
    } else if (route === '#/published') {
      main.appendChild(Object.assign(document.createElement('published-view'), { api: this.api, i18n: this.i18n }));
    } else {
      main.appendChild(Object.assign(document.createElement('ai-wizard'), { api: this.api, i18n: this.i18n }));
    }
  }
}

customElements.define('app-shell', AppShell);
