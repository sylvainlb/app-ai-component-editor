// drafts-view.js — liste des brouillons locaux (localStorage, annexe D), avec
// export/import JSON (lot d'essai inclus) et reprise.
import { listDrafts, deleteDraft, exportDraft, importDraft, saveDraft } from '../lib/draft.js';

export class DraftsView extends HTMLElement {
  connectedCallback() { this.render(); }

  render() {
    const t = this.i18n.t.bind(this.i18n);
    const drafts = listDrafts();
    this.innerHTML = `<h2>${t('app.drafts')}</h2>
      <ul>${drafts.map(d => `<li>
        <a href="#/">${d.label || d.id}</a> — ${d.updatedAt || ''}
        <button data-id="${d.id}" class="export">export</button>
        <button data-id="${d.id}" class="del">✕</button>
      </li>`).join('') || '<li>—</li>'}</ul>
      <textarea id="import" placeholder='{"kind":"ai-component-draft",...}'></textarea>
      <button id="do-import">import</button>`;
    this.querySelectorAll('.del').forEach(b => b.onclick = () => { deleteDraft(b.dataset.id); this.render(); });
    this.querySelectorAll('.export').forEach(b => b.onclick = () => {
      const d = drafts.find(x => x.id === b.dataset.id);
      navigator.clipboard?.writeText(exportDraft(d));
    });
    this.querySelector('#do-import').onclick = () => {
      try {
        const d = importDraft(this.querySelector('#import').value);
        saveDraft(d.id, d);
        this.render();
      } catch (e) { alert(e.message); }
    };
  }
}

customElements.define('drafts-view', DraftsView);
