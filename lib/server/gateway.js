import { json } from './http.js';

// Apply browser-origin checks before invoking any business or storage code.
export async function dispatch(request, handler, endpoint) {
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    const target = new URL(request.url);
    // Next can normalize a loopback request URL to localhost even when opened on 127.0.0.1.
    const local = process.env.NODE_ENV === 'development' &&
      ['localhost','127.0.0.1','[::1]'].includes(target.hostname);
    let allowed = target.origin;
    if (local) {
      const host = request.headers.get('host');
      if (host && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/i.test(host)) {
        try { allowed = new URL(target.protocol+'//'+host).origin; }
        catch { return json({error:'Invalid local host.'},400); }
      }
    } else if (process.env.WEB_PUBLIC_URL) {
      try { allowed = new URL(process.env.WEB_PUBLIC_URL).origin; }
      catch { return json({error:'Check WEB_PUBLIC_URL in the server settings.'},503); }
    }
    if ((origin && origin !== allowed) || (site && !['same-origin','none'].includes(site))) {
      return json({error:'Open Visitinglink at its configured address. Check WEB_PUBLIC_URL and restart the server.'},403);
    }
    const type = (request.headers.get('content-type') || '').split(';')[0].toLowerCase().trim();
    if (type !== (endpoint === 'upload' ? 'multipart/form-data' : 'application/json')) {
      return json({error:'Unsupported request format.'},415);
    }
  }
  try {
    return await handler(request);
  } catch {
    console.error('[Web] Service unavailable',endpoint,request.method);
    return json({error:'Web service unavailable. Please retry.'},503);
  }
}
