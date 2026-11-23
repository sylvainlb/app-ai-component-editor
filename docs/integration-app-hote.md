# Intégration dans l'app hôte (app-supervision)

L'éditeur de composants IA n'est **pas un serveur à part** : c'est un **web component
`<ai-component-editor>`** monté par le shell Orbit de l'app hôte, exactement comme
`<app-store>` ou `<cmp-editor>`. Toutes les données vivent dans le serveur **fap-ldp**
existant :

- composants IA publiés → ressources LDP du conteneur `/components/` (publication `POST /components/`) ;
- registre de modèles → table `ai_models` du déploiement, conteneur `/ai_models/` ;
- sources/contrats → conteneurs publiés existants (`/shapes/`, `/apps/<slug>/shapes`) ;
- exécutions → pile IA du déploiement fap-light, route caddy `/ai/*` (`POST /ai/run`) ;
- brouillon + lot d'essai → localStorage du navigateur uniquement (annexe D de la spec).

## 1. Build du bundle

```bash
cd app-ai-component-editor
npm install
npm run build        # → dist/ai-component-editor.js + dist/manifest.json (sri sha384)
```

## 2. Route dans `app-supervision/orbit.json`

```json
{
  "name": "ai-editor",
  "path": "/ai-editor",
  "menu": true,
  "roles": ["manager", "admin"],
  "components": ["ai-component-editor"]
}
```

et dans le bloc `components` :

```json
"ai-component-editor": "@facis/app-ai-component-editor/dist/ai-component-editor.js"
```

(En dev same-origin : copier `dist/ai-component-editor.js` dans
`app-supervision/public/features-dist/ai-component-editor.js` et pointer la route dessus,
comme les autres features du catalogue.)

## 3. Feature dans le catalogue `app.features`

```bash
psql -f app-ai-component-editor/sql/140_seed_ai_component_editor.sql   # role admin, idempotent
```

Après chaque rebuild, mettre à jour la colonne `sri` avec la valeur `sri` de
`dist/manifest.json` (le check CI seed ↔ manifest est le même que app-store §1.9.8).

## 4. Pré-requis serveur

- fap-ldp avec ext/shacl (chantier 1) : `/shapes/`, `/shapes`, `/apps/<slug>/shapes` ;
- fap-light avec la pile IA active : `COMPOSE_PROFILES=ai` dans `.env`, route caddy `/ai/*` ;
- token OIDC de l'app hôte (orbit.json `client.oidc`) — le composant reçoit `base`/`token`
  du shell ; en dev standalone, `localStorage['app-ai-component-editor:token']`.

## 5. Accès

Menu compte de l'app → **« Mes apps »** (route `/my-apps`, hub `<my-apps>` de
`@facis/app-store`) : liste de vos composants publiés (UI et IA), « Nouveau composant »
→ choix UI (`/editor`) ou IA, « Modifier » par composant.

L'éditeur IA s'ouvre depuis ce hub, ou directement en lien profond :
`https://<pod>/ai-editor` (nouveau composant) et
`https://<pod>/ai-editor?component=<iri>` (révision F7.3 : le composant publié est
rouvert comme brouillon dérivé, lot d'essai non repris — annexe D).
Le composant s'ouvre dans le shell, avec les données servies par le pod fap-ldp —
aucun serveur supplémentaire.
