# AI component editor — chantier 4 (J17)

Spec : `../spec/app-ai-component-editor.md` (rev 9). The editor is a **web component
`<ai-component-editor>` mounted in the host app** (app-supervision / Orbit shell) via
`app.features` + `orbit.json` — **not a standalone server** (rev 9). All data lives in the
fap-ldp server: published AI components are LDP resources in `/components/`, the model
registry is the `ai_models` table, sources/contracts are the published containers. Only the
draft + test sample stay in localStorage (annexe D), exportable/importable as JSON.
Vanilla Web Components (no lit), English pivot, locales in `src/locales/`.
APIs used: `GET /shapes/` (source index), published contracts, `GET /ai/models` and
`POST /ai/run` (AI stack, caddy route `/ai/*`), publication `POST /components/`.

## Host-app integration (the deployment mode)

See **`docs/integration-app-hote.md`** : `npm run build` → `dist/ai-component-editor.js`
+ `dist/manifest.json` (sri sha384) ; route `ai-editor` `/ai-editor` in
`app-supervision/orbit.json` ; seed row in `app.features` via
`sql/140_seed_ai_component_editor.sql`. The app opens it from its menu at
`https://<pod>/ai-editor` (new) and `https://<pod>/ai-editor?component=<iri>`
(F7.3 revision: published component reopened as a derived draft) — normally reached
from the "Mes apps" hub `/my-apps`. No extra server, data served by the pod's fap-ldp.

## Écran principal — assistant cinq étapes (§4.2)

`src/components/wizard.js` : source (package/cœur + conteneur) → modèle (registre, avertissement
« data leaves the server » si remote) → prompt (placeholders par clic des propriétés de la shape
source, prévisualisation, contrôle R1.1) → sortie (texte avec `cmp:outputField`, ou structurée
avec cible épinglée ; contrôle des colonnes de provenance R1.8) → paramètres bornés (R1.6).
Le brouillon est persisté à chaque étape.

## Zone de test (§4.3)

`src/components/test-zone.js` : exécution réelle via `POST /ai/run` avec `componentDraft`
(chemin éditeur = test, annexe C), affichage côte à côte, lot d'essai enregistré avec le
brouillon et rejoué à chaque révision (C8). Publication bloquée sans lot conforme
(structurée) ou vérifié (texte).

## Publication (§4.4, F7.1–F7.3)

`src/components/publish-dialog.js` : vérifications (schéma annexe A embarqué dans
`src/lib/component.js`, modèle présent au registre, placeholders résolvables), bump
MAJEUR/MINEUR (changement de prompt/modèle/source = MAJEUR), `POST /components/`.

## Tests

```bash
npm test          # node --test tck/  (16 tests : validateur annexe A, prompt R1.1,
                  # brouillon/lot annexe D, canPublish, api fetch injecté, montage composant hôte)
npm run build     # bundle dist/ai-component-editor.js + manifest.json (sri) pour l'app hôte
npm run serve     # dev standalone → http://localhost:8080/?base=https://<pod>/&lang=fr
                  # (en prod, le composant est monté par le shell de l'app hôte, pas servi à part)
```

J18 (clôture du J7 du chantier 2) : voir `app-model-editor/src/lib/ai.js`
(`askAssistantViaPile` — NL2fragment passe par la même pile, `POST /ai/run`).
