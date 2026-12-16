/* 彩之語 手機通知（Web Push）的 service worker
   只做三件事：收到推播就跳出通知（同時告訴打開著的網頁；私訊同一個人的合成一則）、點通知打開那一頁。不做快取（網站照常從網路讀）。
   推播內容由 Supabase Edge Function「send-push」送出：{ title, body, url } */
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  var opt = { body: d.body || '', icon: 'icon-192.png?v=3', badge: 'badge-96.png?v=1', data: { url: d.url || './' } };
  // 私訊：同一個人傳來的合成一則（新的蓋掉舊的，一樣會響），不會一則一則疊滿通知中心
  var tag = d.tag || (/#g?chat(=|$)/.test(d.url || '') ? 'rw-chat|' + d.url + '|' + (d.title || '') : '');
  if (tag) { opt.tag = tag; opt.renotify = true; }
  // 也告訴打開著的網頁「收到了」（小鈴鐺的測試通知用來打勾）
  var tell = self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    list.forEach(function(c){ try { c.postMessage({ type: 'rw-push', title: d.title || '' }); } catch (x) {} });
  }).catch(function(){});
  e.waitUntil(Promise.all([self.registration.showNotification(d.title || '彩之語', opt), tell]));
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    var mine = list.filter(function(c){ return c.url.indexOf(self.registration.scope) === 0; });
    for (var i = 0; i < mine.length; i++) if (mine[i].url === url && 'focus' in mine[i]) return mine[i].focus();
    if (mine.length && 'navigate' in mine[0]) return mine[0].focus().then(function(c){ return (c || mine[0]).navigate(url); }).catch(function(){ return self.clients.openWindow(url); });
    return self.clients.openWindow(url);
  }));
});
