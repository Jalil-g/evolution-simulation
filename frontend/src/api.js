// Thin client for the FastAPI backend (backend/main.py).

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '');

/** An error the UI can show as-is. `kind` is 'network' when the server could not be reached. */
export class ApiError extends Error {
  constructor(message, { kind = 'server', status } = {}) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function post(path, form, signal) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { method: 'POST', body: form, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(`Could not reach the simulation server at ${API_URL}.`, { kind: 'network' });
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON body (proxy error page, etc.); handled below.
  }
  if (!response.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : null;
    const fallback =
      response.status === 413 ? 'The file is too large.' : `The server answered with status ${response.status}.`;
    throw new ApiError(detail ?? fallback, { status: response.status });
  }
  return body;
}

/** Parse a VCF on the server without simulating. */
export function inspectFile(file, signal) {
  const form = new FormData();
  form.append('file', file);
  return post('/inspect_file', form, signal);
}

/** Run the simulation. `seed` may be null to let the server pick one. */
export function simulate({ file, generations, selection, locus, seed }, signal) {
  const form = new FormData();
  form.append('file', file);
  form.append('generations', String(generations));
  form.append('selection', selection);
  form.append('locus', String(locus ?? 0));
  if (seed != null) form.append('seed', String(seed));
  return post('/simulate_file', form, signal);
}
