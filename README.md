# AI component editor — chantier 4 (J17)

Spec : `../spec/app-ai-component-editor.md` (rev 6). Vanilla Web Components, English pivot,
locales in `src/locales/`. **No own persistence** (§4.1) : the draft and its test sample live
in localStorage only, exportable/importable as JSON (annexe D). Everything else goes through
existing APIs: `GET /shapes/` (source index), published contracts, `GET /ai/models` and
`POST /ai/run` (AI stack, routed by caddy on `/ai/*`), publication channel `POST /components/`
(app store, J12 staging).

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
npm test          # node --test tck/  (15 tests : validateur annexe A, prompt R1.1,
                  # brouillon/lot annexe D, canPublish, api avec fetch injecté)
npm run serve     # dev server → http://localhost:8080/?base=https://<pod>/
```

J18 (clôture du J7 du chantier 2) : voir `app-model-editor/src/lib/ai.js`
(`askAssistantViaPile` — NL2fragment passe par la même pile, `POST /ai/run`).
