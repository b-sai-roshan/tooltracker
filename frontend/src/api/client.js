const TOKEN_STORAGE_KEY = 'tooltrack_admin_token';

export function getStoredAdminToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAdminToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiFetch(path, options = {}) {
  const { method = 'GET', body = null, headers = {} } = options;
  const token = getStoredAdminToken();

  const requestHeaders = { ...headers };
  if (token && !requestHeaders.Authorization) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let finalBody = undefined;
  if (body instanceof FormData) {
    finalBody = body;
  } else if (body !== null && body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  const res = await fetch(`/api${path}`, {
    method,
    headers: requestHeaders,
    body: finalBody,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : {};

  if (!res.ok) {
    const err = new Error(data.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
