/* Lets browsers offer "Install" for the Hub launcher. It caches nothing: every request goes to the network. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* network as normal */ });
