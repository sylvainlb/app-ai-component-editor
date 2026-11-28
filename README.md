# AI component editor — workstream 4 (J17)

Spec: `../spec/app-ai-component-editor.md` (rev 9). The editor is a **web component
`<ai-component-editor>` mounted in the host app** (app-supervision / Orbit shell) via
`app.features` + `orbit.json` — **not a standalone server** (rev 9). All data lives in the
fap-ldp server: published AI components are LDP resources in `/components/`, the model
registry is the `ai_models` table, sources/contracts are the published containers. Only the
draft + test sample stay in localStorage (appendix D), exportable/importable as JSON.
Vanilla Web Components (no lit), English pivot, locales in `src/locales/`.
APIs used: `GET /shapes/` (source index), published contracts, `GET /ai/models` and
`POST /ai/run` (AI stack, caddy route `/ai/*`), publication `POST /components/`.

## Host-app integration (the deployment mode)

See **`docs/integration-app-hote.md`**: `npm run build` → `dist/ai-component-editor.js`
+ `dist/manifest.json` (sri sha384); route `ai-editor` `/ai-editor` in
`app-supervision/orbit.json`; seed row in `app.features` via
`sql/140_seed_ai_component_editor.sql`. The app opens it from its menu at
`https://<pod>/ai-editor` (new) and `https://<pod>/ai-editor?component=<iri>`
(F7.3 revision: published component reopened as a derived draft) — normally reached
from the "My apps" hub `/my-apps`. No extra server, data served by the pod's fap-ldp.

## Main screen — five-step wizard (§4.2)

`src/components/wizard.js`: source (package/core + container) → model (registry, warning
"data leaves the server" if remote) → prompt (click-to-insert placeholders from the source
shape properties, preview, R1.1 check) → output (text with `cmp:outputField`, or structured
with a pinned target; provenance columns check R1.8) → bounded parameters (R1.6).
The draft is persisted at each step.

## Test zone (§4.3)

`src/components/test-zone.js`: real execution via `POST /ai/run` with `componentDraft`
(editor path = test, appendix C), side-by-side display, test sample saved with the
draft and replayed at each revision (C8). Publication blocked without a conforming
(structured) or verified (text) sample.

## Publication (§4.4, F7.1–F7.3)

`src/components/publish-dialog.js`: checks (appendix A schema embedded in
`src/lib/component.js`, model present in the registry, resolvable placeholders), MAJOR/MINOR
bump (prompt/model/source change = MAJOR), `POST /components/`.

## Tests

```bash
npm test          # node --test tck/  (18 tests: appendix A validator, prompt R1.1,
                  # draft/sample appendix D, canPublish, injected api fetch, host component mounting)
npm run build     # bundle dist/ai-component-editor.js + manifest.json (sri) for the host app
npm run serve     # standalone dev → http://localhost:8080/?base=https://<pod>/&lang=en
                  # (in prod, the component is mounted by the host app shell, not served separately)
```

J18 (closing the J7 of workstream 2): see `app-model-editor/src/lib/ai.js`
(`askAssistantViaPile` — NL2fragment goes through the same stack, `POST /ai/run`).
