// wizard.js — assistant de création en cinq étapes (§4.2), un unique brouillon persisté
// localement à chaque étape (annexe D). La zone de test et la publication sont des étapes
// transverses rendues par <test-zone> et <publish-dialog>.
import { newDraft, buildComponent, validateComponent, revisionKind } from '../lib/component.js';
import { extractPlaceholders, validatePlaceholders, contractProperties, insertPlaceholder, renderPreview } from '../lib/prompt.js';
import { saveDraft, loadDraft, canPublish } from '../lib/draft.js';
import './test-zone.js';
import './publish-dialog.js';

const STEPS = ['source', 'model', 'prompt', 'output', 'params'];

export class AiWizard extends HTMLElement {
  connectedCallback() {
    this.draft = loadDraft('current') || newDraft();
    this.step = 0;
    this.contractProps = [];
    this.models = [];
    this.sources = [];
    this.render();
    this.loadData();
  }

  async loadData() {
    try {
      const idx = await this.api.indexSources();
      this.sources = idx.sources || [];
    } catch { this.sources = []; }
    try {
      const m = await this.api.models();
      this.models = m.models || [];
    } catch { this.models = []; }
    if (this.draft.source?.slug) {
      try { this.contractProps = contractProperties(await this.api.packageContract(this.draft.source.slug)); } catch { /* cœur */ }
    } else if (this.draft.source?.kind === 'core') {
      try { this.contractProps = contractProperties(await this.api.coreContract()); } catch { /* */ }
    }
    this.render();
  }

  persist() {
    this.draft.updatedAt = new Date().toISOString();
    saveDraft('current', this.draft);
  }

  componentDoc() { return buildComponent(this.draft); }

  render() {
    const t = this.i18n.t.bind(this.i18n);
    const step = STEPS[this.step];
    this.innerHTML = `
      <section class="wizard">
        <ol class="steps">${STEPS.map((s, i) => `<li class="${i === this.step ? 'active' : ''}">${t('wizard.step' + (i + 1))}</li>`).join('')}</ol>
        <div class="step-body" id="step-body"></div>
        <footer>
          <button id="back" ${this.step === 0 ? 'disabled' : ''}>${t('wizard.back')}</button>
          <button id="next">${t('wizard.next')}</button>
        </footer>
        <test-zone id="test-zone"></test-zone>
        <publish-dialog id="publish-dialog"></publish-dialog>
      </section>`;
    this.querySelector('#back').onclick = () => { if (this.step > 0) { this.step--; this.render(); } };
    this.querySelector('#next').onclick = () => { if (this.step < STEPS.length - 1) { this.step++; this.render(); } };
    const body = this.querySelector('#step-body');
    this['render_' + step](body);
    // zone de test + publication alimentées par le brouillon courant
    const tz = this.querySelector('#test-zone');
    tz.api = this.api; tz.i18n = this.i18n;
    tz.setDraft(this.draft, this.componentDoc());
    const pd = this.querySelector('#publish-dialog');
    pd.api = this.api; pd.i18n = this.i18n;
    pd.setDraft(this.draft, this.componentDoc(), validateComponent(this.componentDoc()),
                canPublish(this.draft, this.componentDoc(), validateComponent(this.componentDoc())));
  }

  render_source(el) {
    const t = this.i18n.t.bind(this.i18n);
    el.innerHTML = `<h2>${t('wizard.step1')}</h2>
      <label>${t('wizard.source.pick')}</label>
      <select id="src">
        <option value="core">core model (GET /shapes)</option>
        ${this.sources.filter(s => s.kind === 'package' && s.published !== false).map(s =>
          `<option value="${s.slug}" ${this.draft.source?.slug === s.slug ? 'selected' : ''}>${s.slug}@${s.version || ''}</option>`).join('')}
      </select>
      <label>${t('wizard.source.container')}</label>
      <input id="container" value="${this.draft.container || ''}" placeholder="https://<pod>/<table>/">`;
    el.querySelector('#src').onchange = async (e) => {
      const slug = e.target.value;
      if (slug === 'core') {
        this.draft.source = { kind: 'core', contract: 'GET /shapes' };
        this.contractProps = contractProperties(await this.api.coreContract());
      } else {
        const s = this.sources.find(x => x.slug === slug);
        this.draft.source = { kind: 'package', slug, package: s.package, contract: s.contract || `/apps/${slug}/shapes` };
        this.contractProps = contractProperties(await this.api.packageContract(slug));
      }
      this.persist(); this.render();
    };
    el.querySelector('#container').oninput = (e) => { this.draft.container = e.target.value; this.persist(); };
  }

  render_model(el) {
    const t = this.i18n.t.bind(this.i18n);
    el.innerHTML = `<h2>${t('wizard.step2')}</h2>
      <select id="model">
        ${this.models.map(m => `<option value="${m.name}" ${this.draft.model === m.name ? 'selected' : ''}>
          ${m.name} (${m.location === 'remote' ? t('wizard.model.remote') : t('wizard.model.local')})</option>`).join('')}
      </select>
      ${this.draft.model && this.models.find(m => m.name === this.draft.model)?.location === 'remote'
        ? `<p class="warn">⚠ ${t('wizard.model.remote')}</p>` : ''}`;
    el.querySelector('#model').onchange = (e) => { this.draft.model = e.target.value; this.persist(); this.render(); };
  }

  render_prompt(el) {
    const t = this.i18n.t.bind(this.i18n);
    const bad = validatePlaceholders(this.draft.promptTemplate, { app: this.draft.source?.tableNs || '' }, this.contractProps);
    el.innerHTML = `<h2>${t('wizard.step3')}</h2>
      <textarea id="prompt" rows="6" style="width:100%">${this.draft.promptTemplate || ''}</textarea>
      <div class="props">${this.contractProps.map(iri => {
        const local = iri.split('#').pop();
        return `<button class="prop" data-prop="app:${local}">app:${local}</button>`;
      }).join('')}</div>
      <p class="hint">${t('wizard.prompt.placeholder')}</p>
      ${bad.length ? `<p class="warn">⚠ hors contrat (R1.1) : ${bad.join(', ')}</p>` : ''}
      <pre id="preview"></pre>`;
    const ta = el.querySelector('#prompt');
    ta.oninput = () => {
      this.draft.promptTemplate = ta.value; this.persist();
      el.querySelector('#preview').textContent =
        renderPreview(this.draft.promptTemplate, { app: this.draft.source?.tableNs || '' }, {});
      this.render(); // met à jour la liste des placeholders hors contrat
      el.querySelector('#prompt').value = this.draft.promptTemplate;
      el.querySelector('#prompt').focus();
    };
    el.querySelectorAll('.prop').forEach(b => b.onclick = () => {
      const ta2 = el.querySelector('#prompt');
      this.draft.promptTemplate = insertPlaceholder(this.draft.promptTemplate, b.dataset.prop, ta2.selectionStart);
      this.persist(); this.render();
    });
    el.querySelector('#preview').textContent =
      renderPreview(this.draft.promptTemplate, { app: this.draft.source?.tableNs || '' }, {});
  }

  render_output(el) {
    const t = this.i18n.t.bind(this.i18n);
    el.innerHTML = `<h2>${t('wizard.step4')}</h2>
      <label>${t('wizard.output.mode')}</label>
      <select id="mode">
        <option value="cmp:text" ${this.draft.outputMode === 'cmp:text' ? 'selected' : ''}>${t('wizard.output.text')}</option>
        <option value="cmp:structured" ${this.draft.outputMode === 'cmp:structured' ? 'selected' : ''}>${t('wizard.output.structured')}</option>
      </select>
      ${this.draft.outputMode === 'cmp:text' ? `<label>${t('wizard.output.field')}</label><input id="field" value="${this.draft.outputField || ''}">` : ''}
      ${this.draft.outputMode === 'cmp:text' && this.draft.cardinality === 'cmp:perContainer' || this.draft.outputMode === 'cmp:structured'
        ? `<label>${t('wizard.output.target')}</label><input id="target" value="${this.draft.outputTarget || ''}" placeholder="https://<pod>/<table>/">` : ''}
      <p class="hint">${t('wizard.output.provenance')} : ${Object.values(this.draft.provenanceFields).join(', ')}</p>`;
    el.querySelector('#mode')?.addEventListener('change', e => { this.draft.outputMode = e.target.value; this.persist(); this.render(); });
    el.querySelector('#field')?.addEventListener('input', e => { this.draft.outputField = e.target.value; this.persist(); });
    el.querySelector('#target')?.addEventListener('input', e => { this.draft.outputTarget = e.target.value; this.persist(); });
  }

  render_params(el) {
    const t = this.i18n.t.bind(this.i18n);
    el.innerHTML = `<h2>${t('wizard.step5')}</h2>
      <label>${t('wizard.params')}</label>
      <input id="temp" type="number" step="0.1" min="0" max="2" value="${this.draft.parameters.temperature}">
      <input id="maxlen" type="number" min="1" placeholder="maxOutputLength" value="${this.draft.parameters.maxOutputLength ?? ''}">
      <input id="retries" type="number" min="0" max="5" value="${this.draft.parameters.maxRetries}">`;
    el.querySelector('#temp').oninput = e => { this.draft.parameters.temperature = parseFloat(e.target.value); this.persist(); };
    el.querySelector('#maxlen').oninput = e => { this.draft.parameters.maxOutputLength = e.target.value ? parseInt(e.target.value) : undefined; this.persist(); };
    el.querySelector('#retries').oninput = e => { this.draft.parameters.maxRetries = parseInt(e.target.value); this.persist(); };
  }
}

customElements.define('ai-wizard', AiWizard);
