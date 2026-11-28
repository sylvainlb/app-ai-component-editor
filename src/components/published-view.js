// published-view.js — published components (app store channel, POST /components/).
export class PublishedView extends HTMLElement {
  connectedCallback() { this.load(); }

  async load() {
    const t = this.i18n.t.bind(this.i18n);
    this.innerHTML = `<h2>${t('app.published')}</h2><p>${t('common.loading')}</p>`;
    try {
      const idx = await this.api.listComponents();
      const members = idx['http://www.w3.org/ns/ldp#contains'] ?? idx['ldp:contains'] ?? [];
      this.innerHTML = `<h2>${t('app.published')}</h2><ul>${
        members.map(m => `<li>${typeof m === 'object' ? m['@id'] : m}</li>`).join('') || '<li>—</li>'}</ul>`;
    } catch (e) {
      this.innerHTML = `<h2>${t('app.published')}</h2><pre class="error">${e.message}</pre>`;
    }
  }
}

customElements.define('published-view', PublishedView);
