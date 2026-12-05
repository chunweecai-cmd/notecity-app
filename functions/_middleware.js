// One canonical host: notecity.pages.dev and www.notecity.app answer with a 301 to https://notecity.app.
// /api/* is left alone, so pages already open on the old host keep working (a 301 would turn POST into GET).
// Preview deploys (<hash>.notecity.pages.dev) are not redirected, so they stay testable.
const CANONICAL = 'notecity.app';
const MOVED = new Set(['notecity.pages.dev', 'www.notecity.app']);

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (MOVED.has(url.hostname) && !url.pathname.startsWith('/api/')) {
    url.hostname = CANONICAL;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
