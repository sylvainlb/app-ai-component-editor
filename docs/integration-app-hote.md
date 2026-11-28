# Integration into the host app (app-supervision)

The AI component editor is **not a standalone server**: it is a **web component
`<ai-component-editor>`** mounted by the host app's Orbit shell, exactly like
`<app-store>` or `<cmp-editor>`. All data lives in the existing **fap-ldp**
server:

- published AI components → LDP resources of the `/components/` container (publication `POST /components/`);
- model registry → the deployment's `ai_models` table, container `/ai_models/`;
- sources/contracts → existing published containers (`/shapes/`, `/apps/<slug>/shapes`);
- executions → the fap-light deployment's AI stack, caddy route `/ai/*` (`POST /ai/run`);
- draft + test sample → browser localStorage only (appendix D of the spec).

## 1. Bundle build

```bash
cd app-ai-component-editor
npm install
npm run build        # → dist/ai-component-editor.js + dist/manifest.json (sri sha384)
```

## 2. Route in `app-supervision/orbit.json`

```json
{
  "name": "ai-editor",
  "path": "/ai-editor",
  "menu": true,
  "roles": ["manager", "admin"],
  "components": ["ai-component-editor"]
}
```

and in the `components` block:

```json
"ai-component-editor": "@facis/app-ai-component-editor/dist/ai-component-editor.js"
```

(In same-origin dev: copy `dist/ai-component-editor.js` into
`app-supervision/public/features-dist/ai-component-editor.js` and point the route at it,
like the other catalog features.)

## 3. Feature in the `app.features` catalog

```bash
psql -f app-ai-component-editor/sql/140_seed_ai_component_editor.sql   # role admin, idempotent
```

After each rebuild, update the `sri` column with the `sri` value from
`dist/manifest.json` (the CI seed ↔ manifest check is the same as app-store §1.9.8).

## 4. Server prerequisites

- fap-ldp with ext/shacl (workstream 1): `/shapes/`, `/shapes`, `/apps/<slug>/shapes`;
- fap-light with the AI stack active: `COMPOSE_PROFILES=ai` in `.env`, caddy route `/ai/*`;
- host app OIDC token (orbit.json `client.oidc`) — the component receives `base`/`token`
  from the shell; in standalone dev, `localStorage['app-ai-component-editor:token']`.

## 5. Access

App account menu → **"My apps"** (route `/my-apps`, `<my-apps>` hub of
`@facis/app-store`): list of your published components (UI and AI), "New component"
→ UI (`/editor`) or AI choice, "Edit" per component.

The AI editor opens from this hub, or directly via deep link:
`https://<pod>/ai-editor` (new component) and
`https://<pod>/ai-editor?component=<iri>` (F7.3 revision: the published component is
reopened as a derived draft, test sample not carried over — appendix D).
The component opens inside the shell, with data served by the fap-ldp pod —
no additional server.
