-- Seed app.features for the AI component editor (workstream 4) — run once at deployment (role admin,
-- idempotent), same pattern as app-store/sql/130_features_catalogue_v2.sql.
-- The editor is a web component of the HOST app (app-supervision), NOT a standalone server:
-- all its data lives in the fap-ldp server (published AI components in /components/,
-- model registry in /ai_models/, sources in published containers).
INSERT INTO app.features (slug, title_i18n, description_i18n, icon, menu_order, role_min,
                          in_menu, component, route, category, stage, npm_package, version,
                          cdn_url, sri, tag, config_schema, default_enabled)
VALUES (
  'ai-component-editor',
  '{"en": "AI component editor", "fr": "Éditeur de composants IA"}',
  '{"en": "Create, test and publish AI components (chantier 4). Runs on the AI stack POST /ai/run.", "fr": "Créer, tester et publier des composants IA (chantier 4). Exécution via la pile IA POST /ai/run."}',
  'smart_toy',
  50,
  'manager',
  true,
  'ai-component-editor',
  '/ai-editor',
  'tools',
  'code',
  '@facis/app-ai-component-editor',
  '0.1.0',
  '/features-dist/ai-component-editor.js',   -- same-origin in dev; jsDelivr in prod (manifest.json)
  'sha384-Wt4NHvpwJx7DXEMBtfzKZBDM/yW4XY2nfYd5Yv6hqaUx/OrwI+Mx8TR+u1Ncu00O',   -- from dist/manifest.json after `npm run build`
  NULL,
  '{"fields": []}',
  false
)
ON CONFLICT (slug) DO UPDATE SET
  title_i18n = EXCLUDED.title_i18n,
  description_i18n = EXCLUDED.description_i18n,
  component = EXCLUDED.component,
  route = EXCLUDED.route,
  category = EXCLUDED.category,
  npm_package = EXCLUDED.npm_package,
  cdn_url = EXCLUDED.cdn_url,
  sri = EXCLUDED.sri;
