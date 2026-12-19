/* 彩之語 手機通知（Web Push）：小鈴鐺有新通知（預約、提醒、私訊…）時，手機／電腦跳出系統通知
   - 小鈴鐺的面板最上面一行：
       還沒開 →「開啟手機通知」按「開啟」→ 手機問要不要允許 → 允許就記到資料庫（push_subs），接著自動送一則測試通知
       已經開 →「✓ 手機通知已開啟」＋「測試」（再送一則測試通知，看這支手機收不收得到）
       被擋住 → 教怎麼到手機設定打開
   - 測試通知（SQL：push_test、push_test_status）：這支手機收到就打勾；送不到就顯示原因（代碼），按「重新開啟」可以重新登記這支手機
   - iPhone：要先「加入主畫面」、從主畫面的彩之語打開才能開（Safari 分頁不行），這時改顯示怎麼加
   - 已經開過的裝置每次打開網站會再記一次（換帳號登入，通知就跟著換人；登出時 nav.js 的 rwPushOff 先把這支手機從舊帳號拿掉）
   需要：同一層的 sw.js、SQL（手機通知、手機通知3）、Supabase Edge Function「send-push」
   nav.js（網站的小鈴鐺）、admin.html（我的後台的小鈴鐺）會載這支 */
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
  function who(){ var t = tk(); return (t && window.rwTokenSub && window.rwTokenSub(t)) || '1'; }   // 這個分頁登入的是誰（換帳號就要重新記）
  function isAdmin(){ if (/(^|\/)admin\.html$/.test(location.pathname)) return true;   // 我的後台只有管理員能進
    var t = tk(); return !!(t && window.rwTokenSub && window.RW_ADMIN_UID && window.rwTokenSub(t) === window.RW_ADMIN_UID); }
  function rpc(name, body){
    return fetch(SUPA.url + '/rest/v1/rpc/' + name, { method: 'POST',
      headers: { apikey: SUPA.key, Authorization: 'Bearer ' + (tk() || SUPA.key), 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}) })
      .then(function(r){ return r.text().then(function(t){
        var d; try { d = t ? JSON.parse(t) : null; } catch (e) { d = t; }
        if (!r.ok) { var e = new Error((d && d.message) || ('rpc ' + r.status)); e.status = r.status; throw e; }
        return d; }); });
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
  function done(){ ls('rw_push_on', '1'); ls('rw_push_hide', null); try { sessionStorage.setItem('rw_push_sync', who()); } catch (e) {} return 'on'; }
  // 按「開啟」：一定要在按鈕的 click 裡直接呼叫（iPhone 規定）
  function enable(){
    if (PV) { ls('rw_push_pv', '1'); return Promise.resolve('pv'); }
    var p = Notification.requestPermission();
    return Promise.resolve(p).then(function(res){ if (res !== 'granted') { var e = new Error('permission ' + res); e.perm = res || 'default'; throw e; } return reg(); })
      .then(subscribe).then(save).then(done);
  }
  // 「重新開啟」：這支手機的登記失效時，取消舊的、重新登記一次
  function renew(){
    if (PV) return Promise.resolve('pv');
    return reg().then(function(r){
      return r.pushManager.getSubscription().then(function(s){
        if (!s) return r;
        var ep = s.endpoint;
        return rpc('delete_push_sub', { p_endpoint: ep }).catch(function(){}).then(function(){ return s.unsubscribe().catch(function(){}); }).then(function(){ return r; });
      });
    }).then(subscribe).then(save).then(done);
  }
  // 已經允許過：每次打開網站再記一次（一個分頁、一個帳號一次；換帳號登入就記到新帳號）
  function sync(){
    if (PV || !ok || !tk() || Notification.permission !== 'granted') return;
    try { if (sessionStorage.getItem('rw_push_sync') === who()) return; sessionStorage.setItem('rw_push_sync', who()); } catch (e) {}
    reg().then(subscribe).then(save).then(function(){ ls('rw_push_on', '1'); }).catch(function(){});
  }

  // 這支手機收到推播時，sw.js 會告訴打開的網頁（測試通知用來確認「真的送到這支手機」）
  var GOT = 0, waiter = null;
  if (ok && !PV) navigator.serviceWorker.addEventListener('message', function(e){
    if (e.data && e.data.type === 'rw-push') { GOT = Date.now(); if (waiter) waiter(); } });
  // 送一則測試通知，結果：{ok:true}＝這支手機收到了；{ok:false, why, code}＝沒收到（why：sent 送出了但這支沒收到、gone 這支手機的登記失效、server 伺服器出錯、wait 伺服器沒回應）
  function test(){
    if (PV) return new Promise(function(res){ setTimeout(function(){ res({ ok: true, pv: true }); }, 1200); });
    var t0 = Date.now();
    return rpc('push_test').then(function(id){
      return new Promise(function(res){
        var fin0 = false, n = 0, tm = 0;
        function fin(r){ if (fin0) return; fin0 = true; waiter = null; clearTimeout(tm); res(r); }
        waiter = function(){ fin({ ok: true }); };
        if (GOT > t0) return fin({ ok: true });
        (function poll(){
          tm = setTimeout(function(){ n++;
            rpc('push_test_status', { p_id: id }).then(function(s){
              if (fin0) return; s = s || {};
              var code = s.code, rep = String(s.reply || '');
              if (code && (code < 200 || code >= 300)) return fin({ ok: false, why: 'server', code: code, reply: rep });
              if (code && /"sent":0/.test(rep)) return fin({ ok: false, why: /"gone":[1-9]/.test(rep) ? 'gone' : 'server', code: 'S0', reply: rep });
              if ((s.pushed || code) && n >= 4) return fin({ ok: false, why: 'sent', code: 'P', devices: s.devices });
              if (n >= 10) return fin({ ok: false, why: 'wait', code: s.queued ? (s.pushed ? 'P' : 'Q') : 'N', devices: s.devices });
              poll();
            }).catch(function(){ if (fin0) return; if (n >= 10) fin({ ok: false, why: 'wait', code: 'R' }); else poll(); });
          }, 2000);
        })();
      });
    }, function(err){ return { ok: false, why: 'start', code: err && err.status, msg: err && err.message }; });
  }

  // 小鈴鐺面板最上面那一行要顯示什麼：'ask'（開啟）、'on'（已開啟＋測試）、'denied'（被擋住）、'ios'（先加入主畫面）、''（不顯示）
  function state(){
    if (!tk()) return '';
    var hid = +ls('rw_push_hide') || 0; if (hid && Date.now() - hid < 14 * 864e5) return '';
    // 試用版：iPhone 在 Safari 看到的跟正式一樣（先加入主畫面）；網址加 ?pvpush=1 看「從主畫面打開」的樣子
    if (PV) { if (ios && !standalone && !/[?&]pvpush=1/.test(location.search)) return 'ios'; return ls('rw_push_pv') ? 'on' : 'ask'; }
    if (ok) { if (Notification.permission === 'default') return 'ask';
      if (Notification.permission === 'denied') return 'denied';
      return ls('rw_push_on') ? 'on' : 'ask'; }
    if (ios && !standalone) return 'ios';
    return '';
  }
  var CSS = '.rw-npush{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 14px;border-bottom:1px solid var(--line);background:#FFF8EC;text-align:left}'
    + '.rw-npush .i{flex:none;width:32px;height:32px;border-radius:50%;background:#F7EEDF;display:flex;align-items:center;justify-content:center;color:var(--brush)}.rw-npush .i svg{width:17px;height:17px}'
    + '.rw-npush .x1{flex:1;min-width:0}.rw-npush b{display:block;font-size:13.5px;color:var(--brush)}.rw-npush span{display:block;font-size:12px;color:var(--soft);line-height:1.5;margin-top:1px}'
    + '.rw-npush .go{flex:none;font:inherit;font-size:13px;font-weight:600;color:#fff;background:var(--brush);border:0;border-radius:999px;min-height:36px;padding:0 14px;cursor:pointer;white-space:nowrap}.rw-npush .go:disabled{opacity:.6}'
    + '.rw-npush .go.ghost{color:var(--brush);background:#fff;border:1px solid #E2D2B8}'
    + '.rw-npush .no{flex:none;font:inherit;font-size:18px;line-height:1;color:var(--soft);background:none;border:0;width:32px;height:44px;margin-right:-6px;cursor:pointer}'
    + '.rw-npush.done{background:#F1F8F2}.rw-npush.done .i{background:#DDEFE2;color:#3F7A5E}.rw-npush.done b{color:#3F7A5E}'
    + '.rw-npush.bad{background:#FDF1EC}.rw-npush.bad b{color:#A5502F}.rw-npush .why{font-size:11.5px;color:#8F7550;margin-top:3px;word-break:break-all}';
  function css(){ if (document.getElementById('rw-npush-css')) return; var s = document.createElement('style'); s.id = 'rw-npush-css'; s.textContent = CSS; document.head.appendChild(s); }
  var PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(m){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function events(){ return isAdmin() ? '新預約、新會員、退費申請、私訊' : '預約、預約提醒、私訊'; }
  function what(){ return '有' + events() + '時，手機會直接跳出來'; }
  // 送不到的說明：管理員看得到要去哪裡修；會員、引路人只看到簡單的說明＋代碼
  function failText(r){
    var c = r.code == null ? '' : String(r.code);
    if (r.why === 'gone') return { t: '這支手機的通知登記失效了', s: '按「重新開啟」重新登記一次就好', re: true };
    if (r.why === 'sent') return { t: '通知送出了，但這支手機沒收到', s: '看看手機的「設定 → 通知 → 彩之語」有沒有允許、專注模式有沒有關；都沒問題就按「重新開啟」', re: true };
    if (r.why === 'start') return { t: '現在送不了測試通知', s: (r.msg && !/^rpc \d+$/.test(r.msg) ? r.msg : '請稍後再試') + '（代碼 ' + (c || '—') + '）' };
    var hint = '';
    if (isAdmin()) {
      if (c === '401' || c === '403') hint = 'Supabase 的 send-push 要關掉「Verify JWT」';
      else if (c === '404') hint = 'Supabase 找不到 send-push，名字要一模一樣';
      else if (c === 'Q' || c === 'N') hint = '資料庫沒有把通知交給 send-push（pg_net）';
      else if (r.reply) hint = 'send-push 回覆：' + r.reply;
    }
    return { t: '通知暫時送不出去（代碼 ' + (c || '—') + '）', s: r.why === 'wait' ? '伺服器還沒回應，等一下再按「測試」' : '請稍後再試；一直這樣請把這段截圖給彩之語', why: hint };
  }
  // 把那一行畫進 el（小鈴鐺面板裡的 #rw-npush）
  function row(el){
    if (!el) return; var st = state(); if (!st) { el.innerHTML = ''; return; } css();
    function closeBtn(){ return '<button type="button" class="no" aria-label="不要再提醒">×</button>'; }
    function paint(cls, title, sub, btn, extra){
      el.innerHTML = '<div class="rw-npush' + (cls ? ' ' + cls : '') + '"><div class="i">' + PHONE + '</div><div class="x1"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + (extra ? '<div class="why">' + esc(extra) + '</div>' : '') + '</div>' + (btn || '') + closeBtn() + '</div>';
      var box = el.firstChild;
      box.querySelector('.no').onclick = function(e){ e.stopPropagation(); ls('rw_push_hide', String(Date.now())); el.innerHTML = ''; };
      return box;
    }
    function runTest(){
      paint('done', '正在送一則測試通知…', '手機應該會跳出「彩之語通知測試」', '<button type="button" class="go ghost" disabled>測試中…</button>');
      test().then(function(r){
        if (r.ok) { onRow('✓ 收到測試通知了', r.pv ? '試用版只是示範：正式網站才會真的跳出通知' : '之後有' + events() + '，手機就會這樣跳出來'); return; }
        // 資料庫還沒有測試通知的功能（SQL 還沒跑）：一樣算開好了
        if (r.why === 'start' && r.code === 404) { onRow('✓ 手機通知已開啟', isAdmin() ? '測試通知要先在 Supabase 跑「手機通知3」這份 SQL' : ''); return; }
        var f = failText(r);
        var box = paint('bad', f.t, f.s, f.re ? '<button type="button" class="go">重新開啟</button>' : '<button type="button" class="go ghost">再試一次</button>', f.why);
        var b = box.querySelector('.go');
        b.onclick = function(e){ e.stopPropagation(); b.disabled = true;
          if (!f.re) { runTest(); return; }
          b.textContent = '重新開啟中…';
          renew().then(runTest).catch(function(){ b.disabled = false; b.textContent = '重新開啟'; var s = box.querySelector('.x1 span'); if (s) s.textContent = '現在開不了，請稍後再試'; });
        };
      });
    }
    function onRow(title, sub){
      var box = paint('done', title || '✓ 手機通知已開啟', sub || what(), '<button type="button" class="go ghost">測試</button>');
      box.querySelector('.go').onclick = function(e){ e.stopPropagation(); runTest(); };
    }
    if (st === 'ios') {
      paint('', '想在 iPhone 收到通知？', '先按 Safari 下面的分享鍵 → 「加入主畫面」，再從主畫面的彩之語打開，這裡就能開啟手機通知');
    } else if (st === 'denied') {
      paint('bad', '手機通知被擋住了', ios ? '到 iPhone 的「設定 → 通知 → 彩之語」打開「允許通知」，再回來這裡' : '到手機或瀏覽器的「設定 → 通知」找到彩之語（或這個網站），打開「允許通知」，再回來這裡');
    } else if (st === 'on') {
      onRow();
    } else {
      var box = paint('', '開啟手機通知', what(), '<button type="button" class="go">開啟</button>'), go = box.querySelector('.go');
      go.onclick = function(e){ e.stopPropagation(); go.disabled = true; go.textContent = '開啟中…';
        enable().then(function(){ runTest(); }).catch(function(err){
          var perm = err && err.perm;
          if (perm === 'denied') { row(el); return; }
          go.disabled = false; go.textContent = '開啟';
          var t = box.querySelector('.x1 span');
          t.textContent = perm ? '要按「允許」才能收到通知，再按一次「開啟」試試' : '現在開不了，請稍後再試';
          if (!perm && window.console) console.warn('手機通知開不了：', err);
        });
      };
    }
  }
  window.rwPush = { row: row, enable: enable, state: state, sync: sync, test: test };
  Promise.resolve(window.rwAuthReady).then(sync);   // 登入過期的話等 nav.js 續好再記
  var cur = document.getElementById('rw-npush'); if (cur) row(cur);
})();
