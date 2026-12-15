/*
 * The Hub app's service worker: lets browsers offer "Install", and makes the Hub open fast.
 *
 * The Hub page (index.html), manifest and icons are kept on the phone or computer after the first visit.
 * Opening the Hub shows the kept copy straight away and fetches the latest copy from GitHub in the
 * background for next time ("stale while revalidate"). The Hub's own version check (version.json,
 * LiveUpdates) then offers or does a reload when a newer page is up.
 *
 * Always from the network, never kept:
 *   - version.json and this file
 *   - any address with ?v=...: that's a Refresh or a new-version reload, so it must be the newest page
 *   - everything not on this site, including every call to the Hub's server (Google Apps Script)
 */
var CACHE = 'ofm-hub-shell-v1';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  // drop kept copies from older versions of this file
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('ofm-hub-shell-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var scope = self.registration.scope;                       // .../optimalfm-sign/hub/ (or hub-test/)
  if (url.origin !== self.location.origin || req.url.indexOf(scope) !== 0) return;
  var path = url.pathname.slice(new URL(scope).pathname.length);
  if (path === 'version.json' || path === 'sw.js') return;

  var isPage = req.mode === 'navigate' || path === '' || path === 'index.html';
  if (!isPage && !/^(manifest\.json|icon-\d+\.png)$/.test(path)) return;

  var key = isPage ? scope : url.origin + url.pathname;      // one kept copy of the page, whatever ?view= it was opened with
  var fresh = url.searchParams.has('v');

  var net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    // Safari won't show a page a service worker answered with a redirected response: pass on a plain copy
    if (res && res.redirected) return res.blob().then(function (b) { return new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }); });
    if (!res || !res.ok || res.type !== 'basic') return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(key, copy); }).then(function () { return res; }, function () { return res; });
  });
  e.waitUntil(net.then(function () {}, function () {}));    // keep updating the kept copy after the page has its answer

  e.respondWith(fresh
    ? net.catch(function () { return caches.match(key).then(function (hit) { return hit || Response.error(); }); })
    : caches.match(key).then(function (hit) { return hit || net; }));
});
