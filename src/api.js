// api.js — HTTP client, no own persistence (§4.1): everything through existing APIs.
//   GET  /shapes/                    source index (workstream 1, J2)
//   GET  /shapes | /apps/<slug>/shapes   published contracts (workstream 1)
//   GET  /ai/models                  model registry (AI stack, appendix B)
//   POST /ai/run                     run component / draft (AI stack, appendix C)
//   GET|POST /components/            app store publication channel (workstream 3, J12 staging)
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || `HTTP ${status}`);
    this.status = status;
    this.code = code;
  }
}

export function createApi({ base, token, fetchImpl }) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));

  async function req(path, { method = 'GET', accept, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (accept) headers.Accept = accept;
    if (body !== undefined) headers['Content-Type'] = 'application/ld+json';
    const res = await doFetch(base.replace(/\/?$/, '') + path, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      let code = 'http_' + res.status, message = res.statusText;
      try {
        const err = await res.json();
        if (err?.error?.code) { code = err.error.code; message = err.error.message || code; }
      } catch { /* non-JSON */ }
      throw new ApiError(res.status, code, message);
    }
    return res;
  }

  return {
    indexSources: () => req('/shapes/', { accept: 'application/ld+json' }).then(r => r.json()),
    coreContract: () => req('/shapes', { accept: 'application/ld+json' }).then(r => r.json()),
    packageContract: (slug) => req(`/apps/${slug}/shapes`, { accept: 'application/ld+json' }).then(r => r.json()),
    models: () => req('/ai/models', { accept: 'application/json' }).then(r => r.json()),
    // appendix C: componentDraft = editor path (test), default locale en (R1.2)
    runDraft: (componentDraft, source, locale = 'en') => req('/ai/run', {
      method: 'POST', accept: 'application/json',
      body: { componentDraft, source, locale }
    }).then(r => r.json()),
    runComponent: (component, source, locale = 'en') => req('/ai/run', {
      method: 'POST', accept: 'application/json',
      body: { component, source, locale }
    }).then(r => r.json()),
    listComponents: () => req('/components/', { accept: 'application/ld+json' }).then(r => r.json()),
    publishComponent: (doc) => req('/components/', {
      method: 'POST', accept: 'application/ld+json', body: doc
    }).then(r => r.headers.get('Location') || r.url),
    getComponent: (iri) => req(iri.replace(base.replace(/\/?$/, ''), ''), { accept: 'application/ld+json' }).then(r => r.json())
  };
}
