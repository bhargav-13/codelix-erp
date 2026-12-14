// Attendance app: present so the app can be installed to the home screen. It caches nothing:
// attendance always needs the live server, and stale code at a gate is worse than a reload.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
