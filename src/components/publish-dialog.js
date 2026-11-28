// publish-dialog.js — §4.4 / F7.1: checks before cataloguing (appendix A schema,
// model present in the registry, resolvable placeholders, declared provenance), bump
// MAJOR/MINOR (F7.3), publication to the app store channel (POST /components/).
import { revisionKind } from '../lib/component.js';
import { validatePlaceholders, contractProperties } from '../lib/prompt.js';
import { saveDraft } from '../lib/draft.js';

export class PublishDialog extends HTMLElement {
  setDraft(draft, doc, validation, publishable) {
    this.draft = draft; this.doc = doc; this.validation = validation; this.publishable = publishable;
    this.render();
  }

  render() {
    const t = this.i18n.t.bind(this.i18n);
    const v = this.validation || { ok: false, errors: [] };
    this.innerHTML = `
      <section class="publish">
        <h3>${t('publish.title')}</h3>
        ${!v.ok ? `<ul class="error">${v.errors.map(e => `<li>${e.path}: ${e.message}</li>`).join('')}</ul>` : ''}
        ${this.publishable?.ok === false ? `<p class="warn">${t('test.needSample')} (${this.publishable.reason})</p>` : ''}
        <label>${t('publish.version')}</label>
        <select id="bump"><option>MINOR</option><option>MAJOR</option></select>
        <button id="pub" ${v.ok && this.publishable?.ok ? '' : 'disabled'}>${t('publish.button')}</button>
        <div id="pub-out"></div>
      </section>`;
    this.querySelector('#pub').onclick = async () => {
      const bump = this.querySelector('#bump').value;
      const prev = this.draft.publishedDoc || null;
      const auto = revisionKind(prev, this.doc);
      const version = bump === 'MAJOR' || auto === 'MAJOR' ? 'MAJOR' : 'MINOR';
      try {
        const loc = await this.api.publishComponent({ ...this.doc, 'cmp:revision': version });
        this.draft.publishedDoc = this.doc;
        this.draft.publishedAt = new Date().toISOString();
        this.draft.testSample = null; // sample consumed, replayed at the next revision (C8)
        saveDraft('current', this.draft);
        this.querySelector('#pub-out').innerHTML = `<p class="ok">✔ ${t('publish.ok')} (${version}) — ${loc}</p>`;
      } catch (e) {
        this.querySelector('#pub-out').innerHTML = `<pre class="error">${e.code || ''}: ${e.message}</pre>`;
      }
    };
  }
}

customElements.define('publish-dialog', PublishDialog);
