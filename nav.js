/* 共用導覽：登入後把「會員」改成顯示登入帳號；手機漢堡選單把會員排到最上面。
   純讀 localStorage 的 Supabase session，不需載 supabase-js，可在每頁用。 */
// 登入中會員的 token（過期就回 null）：測驗頁用它把結果記到會員本人
window.rwMemberToken=function(){
  try{
    var raw=localStorage.getItem('sb-awqvsddsizqzttzzalps-auth-token');
    if(!raw){ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)){ raw=localStorage.getItem(k); break; } } }
    if(!raw) return null;
    var o=JSON.parse(raw), sess=o&&(o.currentSession||o);
    var at=(sess&&sess.access_token)||null, exp=(sess&&sess.expires_at)||0;
    if(!at) return null;
    if(exp && exp*1000 < Date.now()+30000) return null;
    return at;
  }catch(e){ return null; }
};
// 登入會過期（Supabase 的登入憑證大約 1 小時）：太久沒打開網站，先用續約碼（refresh_token）換新的，再顯示小鈴鐺、💬、⇄
//   window.rwHasSession()：這台裝置有登入（憑證過期但還能續也算）
//   window.rwAuthReady：打開網頁時的續約做完（成功或失敗）才 resolve；要用登入身分的東西等它
//   window.rwAuthRefresh()：快過期就續（回到這個分頁、從背景回來時也會叫）
//   同一個續約碼被兩邊同時拿去換（這裡和 supabase-js、兩個分頁）：Supabase 會給同一組新的，不會被登出
//   舊版 supabase-js 用 navigator.locks 排隊，這裡也排同一把鎖；換回來之前已經被別人換好／登出，就不寫回去
function rwSessKey(){ try{ if(localStorage.getItem('sb-awqvsddsizqzttzzalps-auth-token')!==null) return 'sb-awqvsddsizqzttzzalps-auth-token';
  for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)) return k; } }catch(e){} return 'sb-awqvsddsizqzttzzalps-auth-token'; }
function rwSessObj(){ try{ var raw=localStorage.getItem(rwSessKey()); return raw?JSON.parse(raw):null; }catch(e){ return null; } }
function rwSessNow(){ var o=rwSessObj(); return (o&&(o.currentSession||o))||null; }
function rwSessUid(){ var s=rwSessNow(); return (s&&s.user&&s.user.id)||''; }
window.rwHasSession=function(){ var s=rwSessNow(); return !!(s && (s.access_token||s.refresh_token)); };
(function(){
  var busy=null;
  function fresh(s){ return !!(s && s.access_token && s.expires_at && s.expires_at*1000 > Date.now()+60000); }
  function run(){
    var s=rwSessNow();   // 鎖裡再看一次：別的分頁、supabase-js 可能已經換好了
    if(!s || !s.refresh_token || fresh(s)) return Promise.resolve();
    var rt=s.refresh_token, ac=window.AbortController?new AbortController():null, tm=setTimeout(function(){ if(ac) ac.abort(); },8000);
    return fetch(window.SUPA.url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:window.SUPA.key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:rt}),signal:ac?ac.signal:undefined})
      .then(function(r){ return r.json().catch(function(){ return null; }).then(function(d){
        var o=rwSessObj(), cur=o&&(o.currentSession||o); if(!cur || cur.refresh_token!==rt) return;   // 等的時候已經換好／登出了
        if(r.ok && d && d.access_token && d.refresh_token){
          var ns={}, k; for(k in cur) ns[k]=cur[k]; for(k in d) ns[k]=d[k]; delete ns.weak_password;
          if(!d.expires_at && d.expires_in) ns.expires_at=Math.round(Date.now()/1000)+Number(d.expires_in);
          if(o.currentSession){ o.currentSession=ns; o.expiresAt=ns.expires_at; } else o=ns;
          try{ localStorage.setItem(rwSessKey(),JSON.stringify(o)); }catch(e){}
        } else if(r.status===400 || r.status===401 || r.status===403){
          // 續約碼已經失效（在別的地方登出、太久沒用）：當作沒登入；先等一下，別人（supabase-js、別的分頁）剛好換好的話就不動
          return new Promise(function(ok){ setTimeout(ok,1500); }).then(function(){ var c2=rwSessNow(); if(c2 && c2.refresh_token===rt){ try{ localStorage.removeItem(rwSessKey()); }catch(e){} } });
        }
      }); })
      .catch(function(){})   // 沒網路：先不動，下次再試
      .then(function(){ clearTimeout(tm); });
  }
  window.rwAuthRefresh=function(){
    if(busy) return busy;
    var s=rwSessNow(); if(!s || !s.refresh_token || fresh(s)) return Promise.resolve();
    busy=new Promise(function(res){
      var end=function(){ busy=null; res(); }, t=setTimeout(end,12000);
      rwWithSupa(function(){
        var go=function(){ return run(); }, p;
        try{ p=(navigator.locks && navigator.locks.request)?navigator.locks.request('lock:'+rwSessKey(),go):go(); }catch(e){ p=go(); }
        Promise.resolve(p).then(function(){ clearTimeout(t); end(); },function(){ clearTimeout(t); end(); });
      });
    });
    return busy;
  };
  window.rwAuthReady=window.rwAuthRefresh();
  // 手機從背景回來、回到這個分頁：快過期就先續；別的分頁換了帳號或登出 → 重新整理，不要留著上一個帳號的畫面
  var UID=rwSessUid(), stale=false;
  function back(){ if(stale || rwSessUid()!==UID){ stale=true; location.reload(); return; } window.rwAuthRefresh(); }
  document.addEventListener('visibilitychange',function(){ if(!document.hidden && stale) location.reload(); else if(!document.hidden) window.rwAuthRefresh(); });
  window.addEventListener('pageshow',function(e){ if(e.persisted) back(); });   // 按上一頁回來（瀏覽器留著的舊畫面）
  window.addEventListener('storage',function(e){
    if(e.key!==rwSessKey() && !/^sb-.*-auth-token$/.test(e.key||'')) return;
    var u=function(v){ try{ var o=v&&JSON.parse(v), s=o&&(o.currentSession||o); return (s&&s.user&&s.user.id)||''; }catch(x){ return ''; } };
    if(u(e.oldValue)!==u(e.newValue)){ stale=true; if(!document.hidden) location.reload(); }
  });
})();
// 等登入狀態確定（過期的話先續好）才做：網頁載入完＋rwAuthReady
function rwAfterAuth(fn){ window.addEventListener('load',function(){ (window.rwAuthReady||Promise.resolve()).then(fn); }); }
// 登出前叫：這支手機的手機通知不要再送給這個帳號（SQL：delete_push_sub）；最多等 3 秒，不會卡住登出
window.rwPushOff=function(){
  try{ sessionStorage.removeItem('rw_push_sync'); }catch(e){}
  var p=Promise.resolve(window.rwAuthReady).then(function(){
    var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk || !('serviceWorker' in navigator)) return;
    return navigator.serviceWorker.getRegistration().then(function(r){ return (r&&r.pushManager)?r.pushManager.getSubscription():null; }).then(function(s){
      if(!s) return;
      return new Promise(function(res){ rwWithSupa(function(){
        fetch(window.SUPA.url+'/rest/v1/rpc/delete_push_sub',{method:'POST',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+tk,'Content-Type':'application/json'},body:JSON.stringify({p_endpoint:s.endpoint})}).then(res,res); }); });
    });
  }).catch(function(){});
  return Promise.race([p,new Promise(function(r){ setTimeout(r,3000); })]);
};
(function(){
  try{
    var link=document.querySelector('.rw-links a[href="account.html"]');
    if(!link) return;
    link.classList.add('rw-mem');   // 搭配 style.css 的 @media：手機排到最上面

    // 找 Supabase 的登入 token（key 形如 sb-<ref>-auth-token）
    var raw=null;
    try{ raw=localStorage.getItem('sb-awqvsddsizqzttzzalps-auth-token'); }catch(e){}
    if(!raw){
      try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)){ raw=localStorage.getItem(k); break; } } }catch(e){}
    }
    if(!raw) return;

    var o; try{ o=JSON.parse(raw); }catch(e){ return; }
    var sess = o && (o.currentSession || o);
    var user = (sess && sess.user) || (o && o.user) || null;
    var at = (sess && sess.access_token) || (o && o.access_token) || (Array.isArray(o)&&o[0]) || null;
    if(!user && at){
      try{
        var payload=at.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        var p=JSON.parse(decodeURIComponent(escape(atob(payload))));
        user={email:p.email, user_metadata:p.user_metadata||{}};
      }catch(e){}
    }
    if(!user) return;

    var name=(user.user_metadata&&user.user_metadata.name)||'';
    var txt=name||user.email||'';
    if(!txt) return;
    if(txt.length>16) txt=txt.slice(0,15)+'…';
    link.textContent=txt;
    link.title=user.email||txt;
    link.setAttribute('data-rw-name','');   // 已登入：顯示會員姓名（電腦版放在三條線選單最上面）
  }catch(e){}
})();

// 每日一抽（會員專屬）：點分頁列「每日一抽」、選單的「每日一抽」或網址 #draw，就打開抽卡（用到才載 daily-card.js）
window.rwDraw=function(){
  if(window.RWDaily) return window.RWDaily.open();
  if(window._rwDrawLoading) return; window._rwDrawLoading=true;
  var s=document.createElement('script'); s.src='daily-card.js?v=20261125e';
  s.onload=function(){ window._rwDrawLoading=false; if(window.RWDaily) window.RWDaily.open(); };
  s.onerror=function(){ window._rwDrawLoading=false; };
  document.head.appendChild(s);
};
document.addEventListener('click',function(e){
  var a=e.target.closest && e.target.closest('[data-draw]'); if(!a) return;
  e.preventDefault();
  var cb=document.querySelector('.rw-burger-cb'); if(cb && cb.checked){ cb.checked=false; try{ cb.dispatchEvent(new Event('change')); }catch(_){} }
  window.rwDraw();
});
(function(){ function go(){ if(location.hash==='#draw') window.rwDraw(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
  window.addEventListener('hashchange',go); })();
// 每日星座運勢（會員登入、設定出生年月日才看得到）：首頁分類、選單的「星座運勢」或網址 #horo 打開（用到才載 horoscope.js）
window.rwHoro=function(){
  if(window.RWHoro) return window.RWHoro.open();
  if(window._rwHoroLoading) return; window._rwHoroLoading=true;
  var s=document.createElement('script'); s.src='horoscope.js?v=20261213b';
  s.onload=function(){ window._rwHoroLoading=false; if(window.RWHoro) window.RWHoro.open(); };
  s.onerror=function(){ window._rwHoroLoading=false; };
  document.head.appendChild(s);
};
document.addEventListener('click',function(e){
  var a=e.target.closest && e.target.closest('[data-horo]'); if(!a) return;
  e.preventDefault();
  var cb=document.querySelector('.rw-burger-cb'); if(cb && cb.checked){ cb.checked=false; try{ cb.dispatchEvent(new Event('change')); }catch(_){} }
  window.rwHoro();
});
(function(){ function go(){ if(location.hash==='#horo') window.rwHoro(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
  window.addEventListener('hashchange',go); })();

// 這個帳號是不是引路人（首頁的「會員｜引路人」切換用）：先用這台裝置記住的答案（畫面不閃），再跟資料庫確認（SQL：my_guide）
window.rwIsGuide=function(cb){
  var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk){ cb(false); return; }
  var key='rw_isguide_'+rwTokenSub(tk), c=null; try{ c=localStorage.getItem(key); }catch(e){}
  if(c==='1'||c==='0') cb(c==='1');
  rwWithSupa(function(){
    fetch(window.SUPA.url+'/rest/v1/rpc/my_guide',{method:'POST',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+tk,'Content-Type':'application/json'},body:'{}'})
      .then(function(r){ return r.ok?r.json():null; })
      .then(function(d){ var g=!!(d&&d.enabled), v=g?'1':'0'; try{ localStorage.setItem(key,v); }catch(e){} if(v!==c) cb(g); })
      .catch(function(){ if(c===null) cb(false); });
  });
};

// 新手教學（tour.js，用到才載）：一步一步把按鈕亮起來說明
//   會員：新帳號第一次登入自動出現一次（每台裝置）；會員中心「新手教學」、網址 #tour 可以再看
//   引路人：第一次進引路人後台自動出現一次；引路人後台「新手教學」可以再看
function rwSessUser(){ try{
  var raw=localStorage.getItem('sb-awqvsddsizqzttzzalps-auth-token');
  if(!raw){ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)){ raw=localStorage.getItem(k); break; } } }
  var o=raw&&JSON.parse(raw), ss=o&&(o.currentSession||o); return (ss&&ss.user)||null; }catch(e){ return null; } }
window.rwTour=function(kind,force){
  var go=function(){ if(window.RWTour) window.RWTour.start(kind||'member',!!force); };
  if(window.RWTour) return go();
  if(window._rwTourLoading) return; window._rwTourLoading=true;
  var s=document.createElement('script'); s.src='tour.js?v=20261216a';
  s.onload=function(){ window._rwTourLoading=false; go(); };
  s.onerror=function(){ window._rwTourLoading=false; };
  document.head.appendChild(s);
};
// 還沒看過才自動開（看過或按略過就記在這台裝置）
window.rwTourSeen=function(kind){ var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk) return true; try{ return !!localStorage.getItem('rw_tour_'+(kind==='guide'?'g':'m')+'_'+rwTokenSub(tk)); }catch(e){ return true; } };
window.rwTourAuto=function(kind){ if(!window.rwTourSeen(kind)) window.rwTour(kind); };
window.addEventListener('hashchange',function(){ if(location.hash==='#tour'){ try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){} window.rwTour('member',true); } });
var RW_TOUR_FROM='2026-12-14T00:00:00+08:00';   // 這天以後註冊的帳號，第一次登入才自動出現（舊會員要看可以在會員中心點）
rwAfterAuth(function(){
  var path=(location.pathname.split('/').pop()||'index.html');
  if(/^(admin|phone)\.html$/.test(path)) return;
  if(location.hash==='#tour'){ try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){} setTimeout(function(){ window.rwTour('member',true); },400); return; }
  var tries=0;
  setTimeout(function check(){
    try{
      var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk) return;
      var uid=rwTokenSub(tk); if(!uid || uid===RW_ADMIN_UID || window.rwTourSeen('member')) return;
      var u=rwSessUser(), ca=u&&u.created_at; if(!ca || new Date(ca)<new Date(RW_TOUR_FROM)) return;
      var gp=document.getElementById('guide-portal'); if(gp && gp.offsetParent) return;   // 在引路人後台：那邊有自己的教學
      if(document.body.style.overflow==='hidden' || document.querySelector('.ch-mask:not([hidden]),.dc-mask:not([hidden]),.hr-mask:not([hidden])')){ if(++tries<20) setTimeout(check,1500); return; }   // 別的視窗開著：等它關
      window.rwTour('member');
    }catch(e){}
  },1200);   // 頁面先穩定下來再開
});

// 引路人只給會員看：沒登入的人點到引路人（介紹頁、預約頁的引路人），先請他登入／註冊；免費測驗、商品不用登入
(function(){
  function member(){ return !!(window.rwMemberToken && window.rwMemberToken()) || !!(window.rwHasSession && window.rwHasSession()); }   // 憑證過期但還能續也算（nav.js 會先續）
  function page(u){ return (u.pathname.split('/').pop()||'index.html'); }
  function isGuide(href){ try{ var u=new URL(href,location.href); if(u.origin!==location.origin) return false; var pg=page(u);
    return /^guides?\.html$/.test(pg) || (pg==='booking.html' && u.hash!=='#shop'); }catch(e){ return false; } }
  var CSS='.gt-mask{position:fixed;inset:0;z-index:450;background:linear-gradient(160deg,rgba(248,217,203,.97),rgba(248,232,196,.97) 25%,rgba(218,238,214,.97) 50%,rgba(214,232,242,.97) 75%,rgba(229,222,247,.97));-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font-family:"Noto Sans TC",sans-serif}'+
    '.gt-box{width:100%;max-width:340px;background:#FFFDF8;border:1px solid #EFE3CE;border-radius:22px;box-shadow:0 18px 40px -18px rgba(40,25,10,.45);padding:26px 22px 18px;text-align:center;position:relative}'+
    '.gt-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;background:none;color:#8C7963;font-size:24px;line-height:1;border-radius:50%;cursor:pointer}'+
    '.gt-ring{position:relative;width:88px;height:88px;margin:0 auto 14px;border-radius:50%;background:conic-gradient(from 200deg,#EE9E86,#F3B07C,#F2C56E,#9FD49A,#86C9DA,#8FA6DE,#B0A2E4,#EE9E86);display:flex;align-items:center;justify-content:center}'+
    '.gt-ring::after{content:"";position:absolute;inset:16px;border-radius:50%;background:#FFFDF8}'+
    '.gt-ring svg{position:relative;z-index:1;width:24px;height:24px;fill:none;stroke:#8C7963;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'+
    '.gt-box h3{margin:0 0 6px;font-family:"Noto Serif TC",serif;font-size:20px;font-weight:600;color:#4A3A2A}'+
    '.gt-box p{margin:0 0 18px;font-size:14px;line-height:1.75;color:#5E4B37}'+
    '.gt-ok{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:999px;background:#6B4A33;color:#FFFDF8;font-size:15.5px;font-weight:600;text-decoration:none;box-shadow:0 8px 20px -10px rgba(74,58,42,.6)}'+
    '.gt-alt{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:6px;padding:0 10px;font:inherit;font-size:13.5px;color:#5E4B37;background:none;border:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'+
    '.gt-ok:active,.gt-alt:active,.gt-x:active{opacity:.7}.gt-ok:focus-visible,.gt-alt:focus-visible,.gt-x:focus-visible{outline:2px solid #6B4A33;outline-offset:3px}';
  var box=null, last=null;
  function onKey(e){ if(e.key==='Escape' && box && !box.hasAttribute('data-page')) shut(); }
  function shut(){ if(!box) return; box.remove(); box=null; document.body.style.overflow=''; document.removeEventListener('keydown',onKey); if(last && last.focus) try{ last.focus(); }catch(e){} }
  // next＝登入後要回去的頁面；onPage＝直接打開了引路人的頁面（不能關掉，只能登入或離開）
  function gate(next,onPage){
    if(box) return; last=document.activeElement;
    if(!document.getElementById('gt-css')){ var st=document.createElement('style'); st.id='gt-css'; st.textContent=CSS; document.head.appendChild(st); }
    var shopOk=onPage && page(location)==='booking.html';
    box=document.createElement('div'); box.className='gt-mask'; box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true'); box.setAttribute('aria-label','會員才能看引路人');
    if(onPage) box.setAttribute('data-page','');
    box.innerHTML='<div class="gt-box">'+(onPage?'':'<button type="button" class="gt-x" data-gt-x aria-label="關閉">×</button>')+
      '<div class="gt-ring" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg></div>'+
      '<h3>加入會員，就能看引路人</h3><p>引路人的介紹、可預約時間和預約，<br>登入會員後才看得到。<br>註冊免費，免費測驗不用登入也能玩。</p>'+
      '<a class="gt-ok" href="account.html?next='+encodeURIComponent(next||'index.html')+'">登入／註冊</a>'+
      (onPage?(shopOk?'<button type="button" class="gt-alt" data-gt-shop>先逛商品</button>':'')+'<a class="gt-alt" href="index.html">回首頁</a>':'<button type="button" class="gt-alt" data-gt-x>先不要</button>')+
    '</div>';
    box.addEventListener('click',function(e){ if((e.target===box && !onPage) || e.target.closest('[data-gt-x]')) shut(); if(e.target.closest('[data-gt-shop]')){ shut(); location.hash='#shop'; } });
    document.body.appendChild(box); document.body.style.overflow='hidden'; document.addEventListener('keydown',onKey);
    var f=box.querySelector('.gt-ok'); if(f) setTimeout(function(){ try{ f.focus({preventScroll:true}); }catch(e){} },50);
  }
  window.rwGate=gate;
  // 點到引路人的連結（首頁引路人卡片、全部、分頁列「引路人」、預約引路人…）
  document.addEventListener('click',function(e){
    if(member()) return;
    var sb=e.target.closest && e.target.closest('#bk-segbar [data-v="guides"]');   // 預約頁上面的「引路人」切換
    if(sb){ e.preventDefault(); e.stopPropagation(); gate('booking.html'); return; }
    var a=e.target.closest && e.target.closest('a[href]'); if(!a || a.hasAttribute('data-draw') || !isGuide(a.href)) return;
    e.preventDefault(); e.stopPropagation(); gate(a.getAttribute('href'));
  },true);
  // 直接打開引路人的頁面（分享的連結、書籤）
  function check(){ if(member() || box) return; var pg=page(location);
    if(/^guides?\.html$/.test(pg) || (pg==='booking.html' && location.hash!=='#shop')) gate(pg+location.search+location.hash,true); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',check); else check();
  window.addEventListener('hashchange',check);
  if(window.rwAuthReady) window.rwAuthReady.then(function(){ if(document.readyState!=='loading') check(); });   // 續不了（已經登出）才請他登入
})();

// 新版標題列（每一頁一樣）：彩虹圈＋彩之語｜全部地區▾（首頁）｜🔔｜💬｜☰（電腦）；手機的「會員」在底部分頁列最右邊，不用漢堡選單
// 電腦版「會員」放在 ☰ 選單最上面：已登入顯示會員姓名，沒登入顯示「登入／註冊」
var RW_COUNTIES=['臺北市','新北市','基隆市','桃園市','新竹市','新竹縣','苗栗縣','臺中市','彰化縣','南投縣','雲林縣','嘉義市','嘉義縣','臺南市','高雄市','屏東縣','宜蘭縣','花蓮縣','臺東縣','澎湖縣','金門縣','連江縣'];
(function(){
  try{
    var nav=document.querySelector('.rw-nav'), navIn=nav&&nav.querySelector('.rw-nav-in'); if(!navIn || nav.classList.contains('v2')) return;
    nav.classList.add('v2');
    var pg=(location.pathname.split('/').pop()||'index.html'), home=/^(index\.html)?$/.test(pg);
    if(pg==='account.html') nav.classList.add('rw-nav-mhide');   // 我的（會員中心）：手機版上面不要這排
    var br=navIn.querySelector('.rw-brand'); if(br) br.innerHTML='<i class="rw-ring" aria-hidden="true"></i>彩之語';
    var cur=''; try{ cur=new URLSearchParams(location.search).get('area')||localStorage.getItem('rw_area')||''; }catch(e){}
    var ar=document.createElement('label'); ar.className='rw-area';
    ar.innerHTML='<select id="rw-area" aria-label="選擇地區"><option value="">全部地區</option>'+RW_COUNTIES.map(function(c){ return '<option'+(c===cur?' selected':'')+'>'+c+'</option>'; }).join('')+'</select>';
    var sp=document.createElement('span'); sp.className='rw-nsp';
    var cb=navIn.querySelector('.rw-burger-cb');
    var lk=navIn.querySelector('.rw-links'); if(lk && !lk.querySelector('[data-draw]')){ var dr=document.createElement('a'); dr.href='#draw'; dr.setAttribute('data-draw',''); dr.textContent='每日一抽'; var t=lk.querySelector('a[href="tests.html"]'); lk.insertBefore(dr, t?t.nextSibling:lk.firstChild); }
    if(lk && !lk.querySelector('[data-horo]')){ var hz=document.createElement('a'); hz.href='#horo'; hz.setAttribute('data-horo',''); hz.textContent='星座運勢'; var d0=lk.querySelector('[data-draw]'); lk.insertBefore(hz, d0?d0.nextSibling:lk.firstChild); }
    // 「全部地區」只放在首頁（搜尋用首頁內容裡的搜尋框）
    if(home) navIn.insertBefore(ar, br?br.nextSibling:navIn.firstChild);
    navIn.insertBefore(sp, cb);   // 小鈴鐺、💬 之後會插在 cb 前面
    var ml=lk&&lk.querySelector('a[href="account.html"]');
    if(ml){ var mt=ml.hasAttribute('data-rw-name')?ml.textContent:'登入／註冊';
      ml.classList.add('rw-mtop'); ml.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="10" r="2.9"/><path d="M6.7 18.4c1.1-2.3 3-3.5 5.3-3.5s4.2 1.2 5.3 3.5"/></svg><span></span>';
      ml.querySelector('span').textContent=mt; lk.insertBefore(ml, lk.firstChild); }
    // 選地區：首頁直接篩選；其他頁帶到首頁的引路人
    ar.querySelector('select').onchange=function(){ var v=this.value; try{ localStorage.setItem('rw_area',v); }catch(e){}
      if(window.rwOnArea) window.rwOnArea(v); else location.href='index.html'+(v?'?area='+encodeURIComponent(v):'')+'#hn-gsec'; };
    // 三條線的選單：點選單外面或按 Esc 就收起來；可以用鍵盤打開
    var bcb=navIn.querySelector('.rw-burger-cb'), blb=navIn.querySelector('.rw-burger');
    if(bcb && blb){ blb.removeAttribute('aria-hidden'); blb.setAttribute('role','button'); blb.setAttribute('tabindex','0'); blb.setAttribute('aria-label','選單');
      var sync=function(){ blb.setAttribute('aria-expanded',bcb.checked); }; sync(); bcb.addEventListener('change',sync);
      blb.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); bcb.checked=!bcb.checked; sync(); } });
      document.addEventListener('click',function(e){ if(bcb.checked && !navIn.contains(e.target)){ bcb.checked=false; sync(); } });
      document.addEventListener('keydown',function(e){ if(e.key==='Escape' && bcb.checked){ bcb.checked=false; sync(); } }); }
  }catch(e){}
})();

// 手機版底部分頁列（首頁／測驗／每日一抽／引路人／會員）；訂單從「會員」進去：≤ 768px 才出現；我的後台也有
// 引路人後台（account.html#guide）換成引路人的下排：預約／客戶管理／交易／設定（rwTabs('guide')；按了交給頁面的 rwGuideTab；交易的紅色數字用 rwTabBadge）；私訊用右上角 💬
// 我的後台（admin.html）：預約／用戶管理／設定（按了交給 admin.html 的 rwAdminTab；紅色數字用 rwTabBadge）
(function(){
  var path=(location.pathname.split('/').pop()||'index.html');
  if(/^phone\.html$/.test(path) || document.querySelector('.rw-tab')) return;   // 我的後台也放（跟網站一樣）
  var T=[
    {h:'index.html', t:'首頁', on:/^(index\.html|)$/, i:'<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>'},
    {h:'tests.html', t:'測驗', on:/^(tests|quiz|chakra|numerology)\.html$/, i:'<path d="M12 4.5c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/>'},
    {h:'#draw', t:'每日一抽', draw:true, on:/^$^/, i:'<rect x="6" y="3.5" width="12" height="17" rx="2.5"/><path d="M12 8.6c.3 1.7 1.1 2.5 2.8 2.8-1.7.3-2.5 1.1-2.8 2.8-.3-1.7-1.1-2.5-2.8-2.8 1.7-.3 2.5-1.1 2.8-2.8Z"/>'},
    {h:'booking.html', t:'引路人', on:/^(booking|guide|guides|shop)\.html$/, i:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'},
    {h:'account.html', t:'會員', acct:true, on:/^(account|orders)\.html$/, i:'<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="10" r="2.9"/><path d="M6.7 18.4c1.1-2.3 3-3.5 5.3-3.5s4.2 1.2 5.3 3.5"/>'}
  ];
  var GT=[
    {k:'book', t:'預約', i:'<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m9.3 14.6 1.8 1.8 3.6-3.6"/>'},
    {k:'cust', t:'客戶管理', i:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M15.2 5.6a3.2 3.2 0 0 1 0 6M17 14.7c2 .6 3.2 2.3 3.5 4.8"/>'},
    {k:'tx', t:'交易', i:'<path d="M6.5 3.5h11v17l-2.2-1.5-1.9 1.5-1.9-1.5-1.9 1.5-1.9-1.5-2.2 1.5z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/>'},
    {k:'set', t:'設定', i:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>'}
  ];
  var AT=[{k:'book',t:'預約',i:GT[0].i},{k:'users',t:'用戶管理',i:GT[1].i},{k:'set',t:'設定',i:GT[3].i}];
  var MODE=/^admin\.html$/.test(path)?'admin':'member', GON='book';
  var css=document.createElement('style');
  // 登入畫面不放下排：頁面在 <html> 加 class rw-notab（會員中心、我的後台的登入畫面）
  css.textContent='.rw-tab{display:none}html.rw-notab .rw-tab{display:none!important}@media (max-width:768px){'+
    'body{padding-bottom:calc(60px + env(safe-area-inset-bottom))}html.rw-notab body{padding-bottom:0}'+
    '.rw-tab{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:90;background:rgba(255,253,248,.96);-webkit-backdrop-filter:saturate(1.4) blur(12px);backdrop-filter:saturate(1.4) blur(12px);border-top:1px solid #EADFCC;padding-bottom:env(safe-area-inset-bottom)}'+
    '.rw-tab a{flex:1;min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-decoration:none;color:#8C7963;font:500 11px/1.2 "Noto Sans TC",sans-serif;-webkit-tap-highlight-color:transparent}'+
    '.rw-tab a svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}'+
    '.rw-tab a.on{color:#6B4A33;font-weight:700}.rw-tab a.on svg{stroke-width:2.1}'+
    '.rw-tab .dot{display:none;width:4px;height:4px;border-radius:50%;background:linear-gradient(90deg,#EE9E86,#B0A2E4);margin-top:1px}.rw-tab a.on .dot{display:block}'+
    '.rw-tab .ic{position:relative;display:flex}'+
    '.rw-tab .ic b{position:absolute;top:-5px;right:-11px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:999px;background:#D4694E;color:#fff;font:700 11px/17px "Noto Sans TC",sans-serif;text-align:center;display:none}.rw-tab .ic b.on{display:block}'+
    '.rw-tab a:active{opacity:.6}'+
    '.sp-bar{bottom:calc(56px + env(safe-area-inset-bottom))!important}}';
  document.head.appendChild(css);
  function html(){
    if(MODE==='guide'||MODE==='admin'){ var ad=MODE==='admin';
      return (ad?AT:GT).map(function(x){ var on=x.k===GON; return '<a href="'+(ad?'admin.html':'account.html#guide')+'" data-gtab="'+x.k+'"'+(on?' class="on" aria-current="page"':'')+'><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+x.i+'</svg><b data-tn="'+x.k+'" aria-hidden="true"></b></span>'+x.t+'<span class="dot"></span></a>'; }).join(''); }
    return T.map(function(x){ var on=!x.draw && x.on.test(path); return '<a href="'+x.h+'"'+(x.draw?' data-draw':'')+(on?' class="on" aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+x.i+'</svg>'+(x.acct?acctLabel():x.t)+'<span class="dot"></span></a>'; }).join('');
  }
  function acctLabel(){ return (window.rwHasSession&&window.rwHasSession())?'會員':'登入'; }   // 有登入（過期但能續也算）顯示「會員」
  // 續約做完：續不了（已經登出）就把「會員」改回「登入」、標題列選單的姓名改回「登入／註冊」
  if(window.rwAuthReady) window.rwAuthReady.then(function(){
    var a=document.querySelector('.rw-tab a[href="account.html"]'); if(a && MODE==='member' && a.textContent.indexOf(acctLabel())<0) mount();
    if(!(window.rwHasSession&&window.rwHasSession())){ var ml=document.querySelector('.rw-links a[href="account.html"][data-rw-name]'); if(ml){ ml.removeAttribute('data-rw-name'); ml.removeAttribute('title'); var sp=ml.querySelector('span'); if(sp) sp.textContent='登入／註冊'; else ml.textContent='會員'; } }
  });
  function mount(){ var nav=document.querySelector('.rw-tab');
    if(!nav){ nav=document.createElement('nav'); nav.className='rw-tab'; document.body.appendChild(nav);
      nav.addEventListener('click',function(e){ var a=e.target.closest('[data-gtab]'); if(!a) return; e.preventDefault(); var k=a.getAttribute('data-gtab'); if(MODE==='admin'){ if(window.rwAdminTab) window.rwAdminTab(k); } else if(window.rwGuideTab) window.rwGuideTab(k); }); }
    nav.setAttribute('aria-label',MODE==='guide'?'引路人分頁':MODE==='admin'?'後台分頁':'主要分頁'); nav.setAttribute('data-mode',MODE);
    nav.innerHTML=html();
    document.documentElement.classList.toggle('rw-gmode',MODE==='guide'); window.rwModeBtn();
    if(MODE==='admin' && window.rwAdminSync) window.rwAdminSync();   // 我的後台：哪個亮、紅色數字
  }
  // 換下排：'guide'＝預約／私訊／設定，'member'＝原本的五個
  window.rwTabs=function(m){ m=(m==='guide'||m==='admin')?m:'member'; if(m===MODE && document.querySelector('.rw-tab')) return; MODE=m; if(document.body) mount(); };
  // 引路人下排：哪一個亮起來（私訊是跳出來的視窗，不算）
  window.rwMode=function(){ return MODE; };   // 現在在會員那邊還是引路人後台
  // 管理員帳號：會員這邊顯示「⇄ 後台」（到我的後台）；我的後台那邊是 admin.html 自己的「⇄ 會員」
  window.rwModeBtn=function(){ var b=document.getElementById('rw-modeb'); if(!b) return; var g=MODE==='guide', a=!g&&rwIsAdminTk();
    b.querySelector('span').textContent=g?'會員':(a?'後台':'引路人'); b.setAttribute('aria-label',g?'切換到會員（回首頁）':(a?'切換到我的後台':'切換到引路人後台')); };
  // 下排的紅色數字（我的後台、引路人後台的「交易」）：k＝哪一個、n＝幾筆（0 就不顯示）
  window.rwTabBadge=function(k,n){ var b=document.querySelector('.rw-tab [data-tn="'+k+'"]'); if(!b) return; n=Number(n)||0; b.textContent=n>99?'99+':String(n); b.classList.toggle('on',n>0);
    var a=b.closest('a'); if(a){ var t=a.textContent.replace(/[0-9+]/g,'').trim(); a.setAttribute('aria-label',n>0?t+'，'+n+' 筆待處理':t); } };
  window.rwTabOn=function(k){ GON=k; document.querySelectorAll('.rw-tab [data-gtab]').forEach(function(a){ var on=a.getAttribute('data-gtab')===k; a.classList.toggle('on',on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); }); };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount); else mount();
})();

// 等頁面載入完再用 window.SUPA（有些頁面沒放 supabase-config.js，就自己載）
function rwWithSupa(cb){
  if(window.SUPA) return cb();
  var s=document.createElement('script'); s.src='supabase-config.js'; s.onload=function(){ if(window.SUPA) cb(); }; document.head.appendChild(s);
}
function rwTokenSub(tk){ try{ var p=JSON.parse(decodeURIComponent(escape(atob(tk.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))))); return p.sub||''; }catch(e){ return ''; } }
var RW_ADMIN_UID='0c7fd203-07c3-48ac-b94d-76965acfe733';

// 瀏覽統計：每位訪客、每頁、每天記一次（不記管理員；只有後台看得到）
rwAfterAuth(function(){
  try{
    var tk=window.rwMemberToken&&window.rwMemberToken(); if(tk && rwTokenSub(tk)===RW_ADMIN_UID) return;
    var vid=''; try{ vid=localStorage.getItem('rw_vid')||''; }catch(e){}
    if(!/^[A-Za-z0-9]{8,40}$/.test(vid)){ var c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; vid=''; for(var i=0;i<20;i++) vid+=c.charAt(Math.floor(Math.random()*c.length)); try{ localStorage.setItem('rw_vid',vid); }catch(e){} }
    var path=(location.pathname.split('/').pop()||'index.html').toLowerCase(); if(!/^[a-z0-9_.-]+\.html$/.test(path)) path='index.html';
    rwWithSupa(function(){ fetch(window.SUPA.url+'/rest/v1/rpc/log_view',{method:'POST',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+(tk||window.SUPA.key),'Content-Type':'application/json'},body:JSON.stringify({p_path:path,p_vid:vid}),keepalive:true}).catch(function(){}); });
  }catch(e){}
});

// 網站上方的小鈴鐺：會員看自己的通知（SQL：member_notices、my_notices）；管理員看後台通知（跟後台的鈴鐺同一份已讀）
rwAfterAuth(function(){
  try{
    var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk) return;
    var isAdmin=rwTokenSub(tk)===RW_ADMIN_UID;
    var navIn=document.querySelector('.rw-nav-in'); if(!navIn || document.getElementById('rw-bell')) return;
    var css=document.createElement('style'); css.textContent=
      '.rw-bell-wrap{margin-left:auto;position:static}.rw-bell-wrap~.rw-burger{margin-left:2px}'+
      '.rw-bell{position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;border:1.5px solid var(--line);background:#fff;color:var(--brush);cursor:pointer;padding:0}'+
      '.rw-bell svg{width:18px;height:18px}.rw-bell b{position:absolute;top:-3px;right:-3px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:999px;background:#D4694E;color:#fff;font-size:11px;line-height:17px;text-align:center;display:none}.rw-bell b.on{display:block}'+
      '.rw-npanel{position:absolute;top:calc(100% + 6px);right:10px;width:330px;max-width:calc(100vw - 20px);max-height:70vh;overflow-y:auto;background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 16px 40px -16px rgba(120,90,60,.4);z-index:70;display:none;text-align:left}.rw-npanel.on{display:block}'+
      '.rw-nh{position:sticky;top:0;background:#fff;padding:12px 14px 8px;border-bottom:1px solid var(--line);font-family:"Noto Serif TC",serif;font-weight:600;color:var(--brush);font-size:15px;display:flex;justify-content:space-between;align-items:baseline}.rw-nh a{font-family:"Noto Sans TC",sans-serif;font-weight:400;font-size:12px;color:var(--brush)}'+
      '.rw-ni{display:block;text-decoration:none;color:var(--ink);padding:11px 14px;border-bottom:1px solid var(--line)}.rw-ni:last-child{border-bottom:0}.rw-ni.new{background:#FBF1E2}.rw-ni.pin{background:#F1F8F2}'+
      '.rw-ni .t{display:flex;justify-content:space-between;gap:8px;font-size:13.5px;font-weight:600;color:var(--brush)}.rw-ni .t small{font-weight:400;font-size:12px;color:#8F7550;white-space:nowrap}.rw-ni .t i{font-style:normal;display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}.rw-ni .b{font-size:12.5px;color:var(--soft);margin-top:2px}'+
      '.rw-nempty{padding:28px 16px;text-align:center;color:var(--soft);font-size:13.5px}'+
      '.rw-ntop{position:sticky;top:0;z-index:1;background:#fff}.rw-ntop .rw-nh{position:static}'+
      '.rw-nf{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line)}'+
      '.rw-nf button{font:inherit;font-size:12.5px;color:var(--soft);background:#F7EEDF;border:0;border-radius:999px;min-height:32px;padding:0 12px;cursor:pointer}.rw-nf button.on{background:var(--brush);color:#fff}';
    document.head.appendChild(css);
    var wrap=document.createElement('div'); wrap.className='rw-bell-wrap';
    wrap.innerHTML='<button type="button" class="rw-bell" id="rw-bell" aria-label="通知"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><b id="rw-bell-n"></b></button>';
    var panel=document.createElement('div'); panel.className='rw-npanel'; panel.id='rw-npanel';
    var cb=navIn.querySelector('.rw-burger-cb'); navIn.insertBefore(wrap, cb||navIn.querySelector('.rw-links')); navIn.appendChild(panel);
    var KEY=isAdmin?'rw_notif_seen':'rw_mnotice_seen_'+rwTokenSub(tk), LIST=[];   // 會員：每個帳號各記各的已讀（換帳號不會混在一起）
    // 手機通知（push.js）：面板最上面一行「開啟手機通知／✓ 已開啟＋測試」（會員、引路人、管理員都有）；同一個元素留著，重畫面板時狀態不會不見
    var pushEl=document.createElement('div'); pushEl.id='rw-npush';
    if(!window.rwPush && !document.querySelector('script[src^="push.js"]')){ var ps=document.createElement('script'); ps.src='push.js?v=20261219a'; ps.async=true; document.head.appendChild(ps); }
    if(isAdmin){ try{ if(!localStorage.getItem(KEY)) localStorage.setItem(KEY,new Date().toISOString()); }catch(e){} }  // 跟後台一樣：第一次不把舊資料全算未讀
    function seen(){ try{ return localStorage.getItem(KEY)||(isAdmin?'':localStorage.getItem('rw_mnotice_seen'))||''; }catch(e){ return ''; } }   // 舊版是全部帳號共用一個
    function esc(s){ return (s==null?'':String(s)).replace(/[&<>"]/g,function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]; }); }
    function ago(s){ var d=(Date.now()-new Date(s).getTime())/1000; if(d<60) return '剛剛'; if(d<3600) return Math.floor(d/60)+' 分鐘前'; if(d<86400) return Math.floor(d/3600)+' 小時前'; if(d<86400*7) return Math.floor(d/86400)+' 天前'; var t=new Date(s); return (t.getMonth()+1)+'/'+t.getDate(); }
    function wall(s){ var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(s||'')); return m?(+m[2])+'/'+(+m[3])+' '+m[4]+':'+m[5]:'未定時間'; }
    function badge(){ var s=seen(), n=LIST.filter(function(x){ return !s || new Date(x.ts)>new Date(s); }).length, b=document.getElementById('rw-bell-n'); b.textContent=n>99?'99+':n; b.classList.toggle('on',n>0); }
    var H=function(){ return {apikey:window.SUPA.key,Authorization:'Bearer '+((window.rwMemberToken&&window.rwMemberToken())||tk),'Content-Type':'application/json'}; };   // 開著很久：用續過的新憑證
    function rpc(name){ return fetch(window.SUPA.url+'/rest/v1/rpc/'+name,{method:'POST',headers:H(),body:'{}'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); }
    function rest(q){ return fetch(window.SUPA.url+'/rest/v1/'+q,{headers:H()}).then(function(r){ return r.ok?r.json():[]; }).catch(function(){ return []; }); }
    // 會員：自己的通知
    // 私訊不放小鈴鐺（會員、引路人都一樣；右上角 💬 的紅點就會提醒）；手機通知的測試通知（#pushtest）也不放
    // 我的通知分類：全部／預約／提醒／課程／商品（有的分類才出現；看 member_notices.kind，沒有就看標題）；管理員的後台通知用 ACATS
    var NCATS=[['all','全部'],['booking','預約'],['remind','提醒'],['course','課程'],['shop','商品'],['other','其他']], NCAT='all', LAST={pins:[],prev:''};
    // 管理員的「後台通知」：分類跟後台小鈴鐺一樣（全部｜測驗｜會員・引路人｜預約），四個都固定顯示
    var ACATS=[['all','全部'],['quiz','測驗'],['member','會員・引路人'],['booking','預約']];
    function ncat(x){ var k=String(x.kind||''), t=String(x.title||'');
      if(k==='shop') return 'shop';
      if(/^remind/.test(k)) return 'remind';
      if(k==='refund') return 'course';
      if(/^(booking|status|reschedule|video)$/.test(k)) return /商品/.test(t)?'shop':'booking';
      if(/商品|出貨/.test(t)) return 'shop';
      if(/提醒/.test(t)) return 'remind';
      if(/課程/.test(t)) return 'course';
      if(/預約|改期|視訊|出席|服務已完成|已退費|取消/.test(t)) return 'booking';
      return 'other'; }
    // 不列在這裡的：私訊（💬 看）、測試通知、預約提醒的手機推播（上面已經有置頂提醒）、管理員的手機推播（後台通知另外算）
    function loadMember(){ return rpc('my_notices').then(function(d){ return (Array.isArray(d)?d:[]).filter(function(x){ return !/#g?chat(=|$)|#pushtest$/.test(String(x.link||'')) && !/^(push_remind|admin)$/.test(String(x.kind||'')); }).map(function(x){ return {title:x.title,body:x.body,link:x.link||'orders.html',ts:x.created_at,cat:ncat(x)}; }); }); }
    // 管理員：跟後台鈴鐺一樣的通知（新會員、測驗、引路人申請、引路人新增方案、引路人更新設定、新預約、會員取消、課程退費）
    function loadAdmin(){
      return Promise.all([
        rest('customers?select=id,name,admin_alias,contact,source,result_type,topic,created_at,deleted&order=created_at.desc&limit=300'),
        rest('guides?select=id,name,pending,created_at,deleted&order=created_at.desc&limit=200'),
        rest('transactions?select=*&order=created_at.desc&limit=40'),
        rest('transactions?select=*&cancelled_at=not.is.null&order=cancelled_at.desc&limit=20'),
        rest('course_packages?select=id,customer_id,label,refund_status,refund_amount,refund_requested_at&refund_status=eq.'+encodeURIComponent('申請中')+'&order=refund_requested_at.desc&limit=20'),
        rest('guide_plans?select=*&approved=eq.false&order=created_at.desc&limit=30'),
        rpc('admin_guide_changes')
      ]).then(function(r){
        var C=(r[0]||[]).filter(function(x){ return !x.deleted; }), G=(r[1]||[]).filter(function(x){ return !x.deleted; }), T=(r[2]||[]).slice();
        (r[3]||[]).forEach(function(x){ if(!T.some(function(y){ return y.id===x.id; })) T.push(x); });
        var cn=function(id,t){ var c=C.find(function(x){ return x.id===id; }); return c?(c.admin_alias||c.name||c.contact||'客戶'):((t&&t.guest_name)?t.guest_name+'（訪客）':'客戶'); };
        var gn=function(id){ var g=G.find(function(x){ return x.id===id; }); return g?(g.name||'引路人'):'未指定引路人'; };
        var out=[];
        (Array.isArray(r[5])?r[5]:[]).forEach(function(p){ if(p.approved || p.deleted) return; out.push({dot:'#C9A7DE',cat:'member',title:'引路人新增方案',body:gn(p.guide_id)+'　·　'+(p.label||'方案')+'　·　$'+Number(p.price||0).toLocaleString()+'　·　待審核',ts:p.created_at,link:'admin.html#guide='+encodeURIComponent(p.guide_id)}); });
        // 引路人自己改設定（SQL：admin_guide_changes）：同一位、同一天（台灣時間）合成一則
        var gcg={};
        (Array.isArray(r[6])?r[6]:[]).forEach(function(x){ if(!x || !x.guide_id || !x.kind) return; var d=new Date(x.created_at||0), k=x.guide_id+'|'+(isNaN(d)?'':new Date(d.getTime()+8*36e5).toISOString().slice(0,10)), o=gcg[k];
          if(!o){ o=gcg[k]={dot:'#8DBFB0',cat:'member',title:'引路人更新設定',gid:x.guide_id,nm:x.guide_name,ts:x.created_at,kinds:[],link:'admin.html#guide='+encodeURIComponent(x.guide_id)}; out.push(o); }
          if(new Date(x.created_at||0)>new Date(o.ts||0)) o.ts=x.created_at;
          if(o.kinds.indexOf(x.kind)<0) o.kinds.push(x.kind); });
        Object.keys(gcg).forEach(function(k){ var o=gcg[k], g=G.find(function(x){ return x.id===o.gid; }); o.body=((g&&g.name)||o.nm||'引路人')+'　·　'+o.kinds.join('、'); });
        (Array.isArray(r[4])?r[4]:[]).forEach(function(k){ out.push({dot:'#E0A15E',cat:'booking',title:'課程退費申請',body:cn(k.customer_id)+'　·　'+(k.label||'套裝課程')+'　·　可退 $'+Number(k.refund_amount||0).toLocaleString(),ts:k.refund_requested_at,link:'admin.html'}); });
        C.slice(0,40).forEach(function(c){ var m=c.source==='會員'; out.push({dot:m?'#6FB58C':'#7FA9C4',cat:m?'member':'quiz',title:m?'新會員加入':'過路客完成測驗',body:(c.admin_alias||c.name||(m?'新會員':'過路客'))+(c.result_type?'　·　'+c.result_type:''),ts:c.created_at,link:'admin.html'}); });
        G.forEach(function(g){ if(g.pending) out.push({dot:'#D8A85A',cat:'member',title:'新引路人申請',body:g.name||'（未具名）',ts:g.created_at,link:'admin.html'}); });
        T.forEach(function(t){ if(t.deleted) return;
          if(t.status==='已取消' && t.cancelled_at && /會員自行取消/.test(String(t.notes||''))){ var rf=(/應退 \$(\d+)/.exec(String(t.notes||''))||[])[1]; out.push({dot:'#E08A8A',cat:'booking',title:'會員取消預約',body:cn(t.customer_id,t)+'　·　'+gn(t.guide_id)+'　·　'+wall(t.appointment_at)+(rf?'　·　應退 $'+Number(rf).toLocaleString():''),ts:t.cancelled_at,link:'admin.html'}); return; }
          if(t.status==='已預約' && !/-C$/.test(String(t.order_ref||''))){ var shop=/^商品：/.test(String(t.service||'')); out.push({dot:'#B49BDD',cat:'booking',title:shop?'新商品訂單':'新預約',body:cn(t.customer_id,t)+'　·　'+(shop?String(t.service).replace(/^商品：/,''):gn(t.guide_id)+'　·　'+wall(t.appointment_at))+'　·　$'+Number(t.amount||0).toLocaleString(),ts:t.created_at,link:'admin.html'}); }
        });
        out.sort(function(a,b){ return new Date(b.ts||0)-new Date(a.ts||0); });
        return out.slice(0,40);
      });
    }
    // 會員：24 小時內的預約置頂提醒（不算未讀）
    // 會員：系統自動提醒（SQL：my_reminders → 明天的預約、還沒付款、該約下一堂）；還沒跑 SQL 時退回舊的「24 小時內預約」
    function reminders(){ if(isAdmin) return Promise.resolve([]); return rpc('my_reminders').then(function(d){ if(Array.isArray(d)) return d.map(function(x){ return {title:x.title,body:x.body,link:x.link||'orders.html',cat:'remind'}; }); return remindersOld(); }).then(function(l){ return (l||[]).map(function(x){ x.cat='remind'; return x; }); }); }
    function remindersOld(){ return rpc('my_account').then(function(d){ var out=[], now=Date.now(); ((d&&d.orders)||[]).forEach(function(o){ if(o.status!=='已預約' || !o.appointment_at || /^商品：/.test(String(o.service||''))) return; var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(o.appointment_at); if(!m) return; var t=new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime(); if(t>now && t-now<=86400e3) out.push({title:'提醒：'+(new Date(t).getDate()===new Date().getDate()?'今天':'明天')+' '+m[4]+':'+m[5]+' 有預約',body:(o.guide_name||'引路人')+'　'+(o.service||''),link:'orders.html'}); }); return out; }); }
    var load=isAdmin?loadAdmin:loadMember;
    function draw(pins,prev){ LAST={pins:pins||[],prev:prev}; var h='<div class="rw-ntop"><div class="rw-nh"><span>'+(isAdmin?'後台通知':'我的通知')+'</span>'+(isAdmin?'<a href="admin.html">到後台 ›</a>':'')+'</div>';
      var list=LIST;
      {
        var has={}; LIST.concat(pins||[]).forEach(function(x){ has[x.cat||'other']=1; });
        var cats=isAdmin?ACATS:NCATS.filter(function(c){ return c[0]==='all' || has[c[0]]; });
        if(!isAdmin && NCAT!=='all' && !has[NCAT]) NCAT='all';
        if(cats.length>1) h+='<div class="rw-nf" role="group" aria-label="通知分類">'+cats.map(function(c){ return '<button type="button" data-ncat="'+c[0]+'" aria-pressed="'+(NCAT===c[0])+'"'+(NCAT===c[0]?' class="on"':'')+'>'+c[1]+'</button>'; }).join('')+'</div>';
        if(NCAT!=='all'){ pins=(pins||[]).filter(function(x){ return x.cat===NCAT; }); list=LIST.filter(function(x){ return (x.cat||'other')===NCAT; }); }
      }
      h+='</div>';
      h+=(pins||[]).map(function(x){ return '<a class="rw-ni pin" href="'+esc(x.link)+'"><div class="t"><span>'+esc(x.title)+'</span></div><div class="b">'+esc(x.body)+'</div></a>'; }).join('');
      h+=list.length?list.map(function(x){ var nw=!prev || new Date(x.ts)>new Date(prev); return '<a class="rw-ni'+(nw?' new':'')+'" href="'+esc(x.link)+'"><div class="t"><span>'+(x.dot?'<i style="background:'+x.dot+'"></i>':'')+esc(x.title)+'</span><small>'+ago(x.ts)+'</small></div>'+(x.body?'<div class="b">'+esc(x.body)+'</div>':'')+'</a>'; }).join(''):((pins&&pins.length)?'':'<div class="rw-nempty">'+(NCAT!=='all'?'目前沒有這類通知':isAdmin?'目前沒有新通知':'目前沒有通知<br>預約、改期、取消都會在這裡通知你')+'</div>');
      panel.innerHTML=h;
      var tp=panel.querySelector('.rw-ntop'); if(tp) tp.parentNode.insertBefore(pushEl, tp.nextSibling); }
    function refresh(){ if(document.hidden) return; Promise.resolve(window.rwAuthRefresh&&window.rwAuthRefresh()).then(function(){ rwWithSupa(function(){ load().then(function(l){ LIST=l||[]; badge(); }); }); }); }
    document.getElementById('rw-bell').onclick=function(e){ e.stopPropagation();
      if(panel.classList.toggle('on')){ NCAT='all'; var prev=seen(); try{ localStorage.setItem(KEY,new Date().toISOString()); }catch(x){} draw([],prev); badge(); if(window.rwPush) window.rwPush.row(pushEl);
        rwWithSupa(function(){ Promise.all([load(),reminders()]).then(function(r){ LIST=r[0]||LIST; draw(r[1],prev); badge(); }); }); } };
    panel.addEventListener('click',function(e){ e.stopPropagation(); var c=e.target.closest('[data-ncat]'); if(c){ NCAT=c.getAttribute('data-ncat'); draw(LAST.pins,LAST.prev); } });
    document.addEventListener('click',function(){ panel.classList.remove('on'); });
    refresh(); setInterval(refresh,60000);
    document.addEventListener('visibilitychange',function(){ if(!document.hidden) refresh(); });   // 從背景回來馬上更新
  }catch(e){}
});

// 私訊（會員 ↔ 預約過的引路人、會員 ↔ 彩之語官方）：右上角 💬（小鈴鐺右邊；手機是最右上角），有新訊息顯示紅點；點了打開對話（用到才載 chat.js）
// 引路人帳號：紅點也算客人傳來的，打開後上面可以切換「會員｜引路人」（不管在會員這邊還是引路人後台都一樣）
// 會員的清單最上面固定是「彩之語 官方」（#chat=official，客服聯絡的連結也用這個）
// 網址 #chat、#chat=<引路人 id>、#chat=official（會員）、#gchat（引路人）也會打開
// 管理員帳號：網站上的 💬 跟後台一樣（上面切換「會員｜引路人」）；在引路人頁按私訊＝以官方身分跟這位引路人聊
function rwChatRole(){ return (window.rwMode&&window.rwMode()==='guide')?'guide':'member'; }
function rwIsAdminTk(){ var tk=window.rwMemberToken&&window.rwMemberToken(); return !!tk && rwTokenSub(tk)===RW_ADMIN_UID; }
window.rwChat=function(opt){
  opt=opt||{};
  if((!opt.role||opt.role==='member') && rwIsAdminTk()) opt=(opt.id&&opt.id!=='official')?{role:'admin_g',id:opt.id,name:opt.name||''}:{role:'admin',auto:true};
  if(window.RWChat) return window.RWChat.open(opt);
  if(window._rwChatLoading) return; window._rwChatLoading=true;
  var s=document.createElement('script'); s.src='chat.js?v=20261215a';
  s.onload=function(){ window._rwChatLoading=false; if(window.RWChat) window.RWChat.open(opt); };
  s.onerror=function(){ window._rwChatLoading=false; };
  document.head.appendChild(s);
};
(function(){ function go(){ var h=location.hash, m;
    if(h==='#gchat') window.rwChat({role:'guide'});
    else if((m=/^#chat(?:=([0-9a-zA-Z-]+))?$/.exec(h))) window.rwChat({role:'member', id:m[1]||''}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
  window.addEventListener('hashchange',go); })();
rwAfterAuth(function(){
  try{
    var tk=window.rwMemberToken&&window.rwMemberToken(); if(!tk) return;
    var CHAT_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5a7.5 7.5 0 0 1-11 6.6L4 20l1-4.2A7.5 7.5 0 1 1 20 12.5Z"/><path d="M8.8 12.5h.01M12 12.5h.01M15.2 12.5h.01"/></svg>';
    var css=document.createElement('style'); css.textContent='.rw-chatb svg{width:19px;height:19px}'+
      '.rw-nav.v2 .rw-mode-wrap{order:8;margin-left:2px}'+
      '.rw-modeb{position:relative;display:flex;align-items:center;gap:4px;height:36px;padding:0 11px 0 9px;border-radius:999px;border:1px solid #E2D2B8;background:rgba(255,255,255,.75);color:var(--brush);font:600 13px/1 "Noto Sans TC",sans-serif;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}'+
      '.rw-modeb svg{flex:none;width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'+
      '.rw-modeb:active{opacity:.6}.rw-modeb:focus-visible{outline:2px solid #C9A7DE;outline-offset:2px}'+
      '@media (max-width:768px){.rw-gmode .rw-nav.rw-nav-mhide{display:block}}'+   /* 引路人後台：手機上面也有標題列 */
      '@media (max-width:360px){.rw-modeb{padding:0 8px 0 7px;gap:3px}}';
    document.head.appendChild(css);
    var navIn=document.querySelector('.rw-nav-in');
    if(navIn && !document.getElementById('rw-chatb')){
      var w=document.createElement('div'); w.className='rw-chat-wrap';
      w.innerHTML='<button type="button" class="rw-bell rw-chatb" id="rw-chatb" aria-label="私訊">'+CHAT_SVG+'<b id="rw-chat-n"></b></button>';
      var bell=navIn.querySelector('.rw-bell-wrap'), cb=navIn.querySelector('.rw-burger-cb');
      navIn.insertBefore(w, bell?bell.nextSibling:(cb||navIn.querySelector('.rw-links')));   // 小鈴鐺右邊
      document.getElementById('rw-chatb').onclick=function(e){ e.stopPropagation(); window.rwChat({pref:rwChatRole()}); };   // 引路人帳號：上面切換「會員｜引路人」（先選有新訊息的那邊，不然選現在這邊）
    }
    // 引路人帳號：💬 右邊「⇄ 引路人」（會員這邊，按了到引路人後台）／「⇄ 會員」（引路人後台，按了回首頁）
    // 管理員帳號：💬 右邊「⇄ 後台」（按了到我的後台；我的後台右上角有「⇄ 會員」回首頁）
    var addModeBtn=function(){
      if(document.getElementById('rw-modeb')) return;
      var mw=document.createElement('div'); mw.className='rw-mode-wrap';
      mw.innerHTML='<button type="button" class="rw-modeb" id="rw-modeb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/></svg><span></span></button>';
      var cw=navIn.querySelector('.rw-chat-wrap'), cb2=navIn.querySelector('.rw-burger-cb');
      navIn.insertBefore(mw, cw?cw.nextSibling:(cb2||navIn.querySelector('.rw-links')));
      mw.querySelector('button').onclick=function(e){ e.stopPropagation(); if(rwChatRole()==='guide') location.href='index.html'; else if(rwIsAdminTk()) location.href='admin.html'; else location.href='account.html#guide'; };
      window.rwModeBtn(); if(window.rwChatBadge) window.rwChatBadge();
    };
    if(navIn && !/^admin\.html$/.test(location.pathname.split('/').pop())){
      if(rwIsAdminTk()) addModeBtn();
      else if(window.rwIsGuide) window.rwIsGuide(function(g){
        if(!g){ var mb=document.getElementById('rw-modeb'); if(mb) mb.parentNode.remove(); return; }
        addModeBtn();
      });
    }
    // 沒有標題列的頁面（手機的會員中心）：放在頁面自己準備的位置
    document.querySelectorAll('[data-rw-chat-slot]').forEach(function(sl){ if(sl.querySelector('button')) return;
      sl.innerHTML='<button type="button" class="rw-bell rw-chatb" aria-label="私訊">'+CHAT_SVG+'<b class="rw-chat-n2"></b></button>';
      sl.querySelector('button').onclick=function(){ window.rwChat({pref:rwChatRole()}); }; });
    // 還沒看的私訊數：右上角 💬＝會員那邊＋引路人那邊加起來（不是引路人的話引路人那邊是 0）；管理員＝會員＋引路人傳給官方的
    window.rwChatBadge=function(){ if(document.hidden) return; Promise.resolve(window.rwAuthRefresh&&window.rwAuthRefresh()).then(function(){ rwWithSupa(function(){
      var one=function(f){ return fetch(window.SUPA.url+'/rest/v1/rpc/'+f,{method:'POST',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+((window.rwMemberToken&&window.rwMemberToken())||tk),'Content-Type':'application/json'},body:'{}'})
        .then(function(r){ return r.ok?r.json():0; }).then(function(n){ return n&&typeof n==='object'?(Number(n.m)||0)+(Number(n.g)||0):(Number(n)||0); }).catch(function(){ return 0; }); };
      var adm=rwTokenSub(tk)===RW_ADMIN_UID;
      (adm?Promise.all([one('admin_chat_unread'),0]):Promise.all([one('my_chat_unread'),one('guide_chat_unread')])).then(function(r){ var n=r[0]+r[1];
          document.querySelectorAll('#rw-chat-n,.rw-chat-n2').forEach(function(b){ b.textContent=n>99?'99+':n; b.classList.toggle('on',n>0); });
          }); }); }); };
    window.rwChatBadge(); setInterval(window.rwChatBadge,60000);
    document.addEventListener('visibilitychange',function(){ if(!document.hidden) window.rwChatBadge(); });   // 從背景回來馬上更新
  }catch(e){}
});
