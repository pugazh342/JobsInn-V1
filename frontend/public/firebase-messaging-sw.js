/* JobsIn Firebase Messaging Service Worker
 * - notificationclick handler registered BEFORE importing FCM scripts.
 * - Uses Firebase web config passed via query string (public config only; no admin secrets).
 * - Option 2 (token/getToken) path; compatible with firebase-admin 13.x server sends.
 */

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  let targetPath = '/';
  if (typeof data.link === 'string') {
    const link = data.link.trim();
    // Allow only relative same-origin paths ("/path"), reject protocol-relative ("//") and external URLs.
    if (link.startsWith('/') && !link.startsWith('//')) {
      targetPath = link;
    }
  }

  // Same-origin validation only.
  const url = new URL(targetPath, self.location.origin);
  if (url.origin !== self.location.origin) return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin && 'focus' in client) {
            client.navigate(url.href);
            return client.focus();
          }
        } catch {
          // ignore
        }
      }
      if (clients.openWindow) return clients.openWindow(url.href);
      return undefined;
    })
  );
});

try {
  importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

  const params = new URL(self.location.href).searchParams;
  const config = {
    apiKey: params.get('apiKey') || undefined,
    authDomain: params.get('authDomain') || undefined,
    projectId: params.get('projectId') || undefined,
    storageBucket: params.get('storageBucket') || undefined,
    messagingSenderId: params.get('messagingSenderId') || undefined,
    appId: params.get('appId') || undefined,
  };

  if (config.apiKey && config.projectId && config.messagingSenderId && config.appId) {
    firebase.initializeApp(config);
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || 'JobsIn update';
      const body = payload?.notification?.body || payload?.data?.body || 'You have a new update on JobsIn.';
      const link = payload?.fcmOptions?.link || payload?.data?.link || '/';
      self.registration.showNotification(title, {
        body,
        data: { link },
      });
    });
  }
} catch (e) {
  // SW should remain safe even if messaging init fails.
}
