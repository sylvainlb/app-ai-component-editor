// test-zone.js — §4.3: real execution on real data via POST /ai/run (componentDraft,
// editor path), side-by-side display, test sample saved with the draft (appendix D)
// and replayed at each revision (C8). Publication impossible without a conforming sample (canPublish).
import { saveDraft } from '../lib/draft.js';

export class TestZone extends HTMLElement {
  setDraft(draft, doc) {
    this.draft = draft; this.doc = doc;
    this.render();
  }

  render() {
    const t = this.i18n.t.bind(this.i18n);
    const sample = this.draft?.testSample;
    this.innerHTML = `
      <section class="test-zone">
        <h3>${t('test.sample')}</h3>
        <input id="sample-source" placeholder="${this.draft?.container || 'source IRI'}" value="${this.draft?.container || ''}">
        <button id="run">${t('test.run')}</button>
        <div id="test-result"></div>
        ${sample ? `<p>✔ ${t('test.sample')} — ${sample.ranAt} — ${sample.conform ? t('test.conform') : t('test.notconform')}</p>` : `<p class="warn">${t('test.needSample')}</p>`}
      </section>`;
    this.querySelector('#run').onclick = async () => {
      const source = this.querySelector('#sample-source').value || this.draft.container;
      const out = this.querySelector('#test-result');
      out.textContent = '…';
      try {
        const res = await this.api.runDraft(this.doc, source, this.i18n.locale);
        // 200/202 = executed; the validation report (422 output_validation_failed) = not conforming
        const conform = this.doc['cmp:outputMode'] === 'cmp:text' ? !!res.patched || !!res.written || !!res.job
                                                                    : !!res.written;
        this.draft.testSample = { source, ranAt: new Date().toISOString(), conform };
        saveDraft('current', this.draft);
        out.innerHTML = `<pre>${JSON.stringify(res, null, 2)}</pre>`;
      } catch (e) {
        const conform = false;
        this.draft.testSample = { source, ranAt: new Date().toISOString(), conform };
        saveDraft('current', this.draft);
        out.innerHTML = `<pre class="error">${e.code || ''}: ${e.message}${e.validationReport ? '\n' + JSON.stringify(e.validationReport) : ''}</pre>`;
      }
      this.render();
    };
  }
}

customElements.define('test-zone', TestZone);
