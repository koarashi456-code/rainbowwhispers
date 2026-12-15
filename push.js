/* 彩之語 手機通知（Web Push）：小鈴鐺有新通知（預約、提醒、私訊…）時，手機／電腦跳出系統通知
   - 小鈴鐺的面板最上面多一行「開啟手機通知」，按「開啟」→ 手機問要不要允許 → 允許就記到資料庫（push_subs）
   - iPhone：要先「加入主畫面」、從主畫面的彩之語打開才能開（Safari 分頁不行），這時改顯示怎麼加
   - 已經開過的裝置每次打開網站會再記一次（換帳號登入，通知就跟著換人）
   需要：同一層的 sw.js、SQL（push_subs、save_push_sub、push_public_key）、Supabase Edge Function「send-push」
   nav.js 會載這支（會員、引路人；管理員不載） */
(function(){
  if (window.rwPush) return;
  var SUPA = window.SUPA || {}, FN = SUPA.url + '/functions/v1/send-push';
  var PV = !!window.RW_PV_PAGES;   // 試用版：只示範，不真的開
  var ua = navigator.userAgent || '';
  var ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext !== false;
  function ls(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function tk(){ return window.rwMemberToken && window.rwMemberToken(); }
  function rpc(name, body){
    return fetch(SUPA.url + '/rest/v1/rpc/' + name, { method: 'POST',
      headers: { apikey: SUPA.key, Authorization: 'Bearer ' + (tk() || SUPA.key), 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}) })
      .then(function(r){ if (!r.ok) throw new Error('rpc ' + r.status); return r.text(); })
      .then(function(t){ try { return t ? JSON.parse(t) : null; } catch (e) { return t; } });
  }
  function b64u(s){ s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  // 公開金鑰：先問資料庫；還沒有（第一次）就請 send-push 產生一組
  function key(){
    return rpc('push_public_key').catch(function(){ return null; }).then(function(k){
      if (k) return k;
      return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"op":"key"}' })
        .then(function(r){ return r.json(); }).then(function(d){ return d && d.key; });
    });
  }
  function reg(){ return navigator.serviceWorker.register('sw.js', { scope: './' }).then(function(){ return navigator.serviceWorker.ready; }); }
  function save(sub){ var j = sub.toJSON();
    return rpc('save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: ua.slice(0, 200) }); }
  function subscribe(r){
    return r.pushManager.getSubscription().then(function(s){
      if (s) return s;
      return key().then(function(k){ if (!k) throw new Error('nokey');
        return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k) }); });
    });
  }
  // 按「開啟」：一定要在按鈕的 click 裡直接呼叫（iPhone 規定）
  function enable(){
    if (PV) { ls('rw_push_pv', '1'); return Promise.resolve('pv'); }
    var p = Notification.requestPermission();
    return Promise.resolve(p).then(function(res){ if (res !== 'granted') { var e = new Error('permission ' + res); e.perm = res || 'default'; throw e; } return reg(); })
      .then(subscribe).then(save).then(function(){ ls('rw_push_on', '1'); try { sessionStorage.setItem('rw_push_sync', '1'); } catch (e) {} return 'on'; });
  }
  // 已經允許過：每次打開網站再記一次（一個分頁一次）
  function sync(){
    if (PV || !ok || !tk() || Notification.permission !== 'granted') return;
    try { if (sessionStorage.getItem('rw_push_sync')) return; sessionStorage.setItem('rw_push_sync', '1'); } catch (e) {}
    reg().then(subscribe).then(save).then(function(){ ls('rw_push_on', '1'); }).catch(function(){});
  }
  // 小鈴鐺面板最上面那一行要顯示什麼：'ask'（開啟）、'ios'（先加入主畫面）、''（不顯示）
  function state(){
    if (!tk()) return '';
    var hid = +ls('rw_push_hide') || 0; if (hid && Date.now() - hid < 14 * 864e5) return '';
    // 試用版：iPhone 在 Safari 看到的跟正式一樣（先加入主畫面）；網址加 ?pvpush=1 看「從主畫面打開」的樣子
    if (PV) { if (ios && !standalone && !/[?&]pvpush=1/.test(location.search)) return 'ios'; return ls('rw_push_pv') ? '' : 'ask'; }
    if (ok) { if (Notification.permission === 'default') return 'ask';
      if (Notification.permission === 'granted' && !ls('rw_push_on')) return 'ask';
      return ''; }
    if (ios && !standalone) return 'ios';
    return '';
  }
  var CSS = '.rw-npush{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 14px;border-bottom:1px solid var(--line);background:#FFF8EC}'
    + '.rw-npush .i{flex:none;width:32px;height:32px;border-radius:50%;background:#F7EEDF;display:flex;align-items:center;justify-content:center;color:var(--brush)}.rw-npush .i svg{width:17px;height:17px}'
    + '.rw-npush .x1{flex:1;min-width:0}.rw-npush b{display:block;font-size:13.5px;color:var(--brush)}.rw-npush span{display:block;font-size:12px;color:var(--soft);line-height:1.5;margin-top:1px}'
    + '.rw-npush .go{flex:none;font:inherit;font-size:13px;font-weight:600;color:#fff;background:var(--brush);border:0;border-radius:999px;min-height:36px;padding:0 14px;cursor:pointer}.rw-npush .go:disabled{opacity:.6}'
    + '.rw-npush .no{flex:none;font:inherit;font-size:18px;line-height:1;color:var(--soft);background:none;border:0;width:32px;height:44px;margin-right:-6px;cursor:pointer}'
    + '.rw-npush.done{background:#F1F8F2}';
  function css(){ if (document.getElementById('rw-npush-css')) return; var s = document.createElement('style'); s.id = 'rw-npush-css'; s.textContent = CSS; document.head.appendChild(s); }
  var PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>';
  // 把那一行畫進 el（nav.js 小鈴鐺面板裡的 #rw-npush）
  function row(el){
    if (!el) return; var st = state(); if (!st) { el.innerHTML = ''; return; } css();
    if (st === 'ios') {
      el.innerHTML = '<div class="rw-npush"><div class="i">' + PHONE + '</div><div class="x1"><b>想在 iPhone 收到通知？</b><span>先按 Safari 下面的分享鍵 → 「加入主畫面」，再從主畫面的彩之語打開，這裡就能開啟手機通知</span></div><button type="button" class="no" aria-label="不要再提醒">×</button></div>';
    } else {
      el.innerHTML = '<div class="rw-npush"><div class="i">' + PHONE + '</div><div class="x1"><b>開啟手機通知</b><span>有新預約、提醒、私訊時，手機會直接跳出來</span></div><button type="button" class="go">開啟</button><button type="button" class="no" aria-label="先不要">×</button></div>';
    }
    var box = el.firstChild, go = box.querySelector('.go');
    box.querySelector('.no').onclick = function(e){ e.stopPropagation(); ls('rw_push_hide', String(Date.now())); el.innerHTML = ''; };
    if (go) go.onclick = function(e){ e.stopPropagation(); go.disabled = true; go.textContent = '開啟中…';
      enable().then(function(r){
        box.className = 'rw-npush done';
        box.innerHTML = '<div class="i">' + PHONE + '</div><div class="x1"><b>✓ 手機通知已開啟</b><span>' + (r === 'pv' ? '試用版只是示範：正式網站才會真的跳出通知' : '之後有新通知，手機會跳出提醒') + '</span></div>';
      }).catch(function(err){
        var perm = err && err.perm;
        go.disabled = false; go.textContent = '開啟';
        var t = box.querySelector('.x1 span');
        t.textContent = perm === 'denied' ? '通知被擋住了：到手機的「設定 → 通知」找到彩之語（或瀏覽器），打開「允許通知」再按一次'
          : perm ? '要按「允許」才能收到通知，再按一次「開啟」試試'
          : '現在開不了，請稍後再試';
        if (!perm && window.console) console.warn('手機通知開不了：', err);
      });
    };
  }
  window.rwPush = { row: row, enable: enable, state: state, sync: sync };
  sync();
  var cur = document.getElementById('rw-npush'); if (cur) row(cur);
})();
