/* 彩之語：引路人分類（我的後台、引路人後台共用；存在 guides.services）
   選好的分類一個一個列出來（點 × 拿掉）；下面一個下拉選單加分類，清單沒有的選「其他（自己填）」打字加入。
   分類會顯示在引路人介紹頁，首頁、預約頁點分類也用這份找引路人，所以盡量從清單選，名字才會一致。
   用法：RWCats.mount(容器, {value:[目前的分類], extra:[其他引路人用過的分類], save:function(新清單){ return Promise }, after:function(新清單){} }) */
(function(){
  if(window.RWCats) return;
  // 預設清單：跟申請表的「擅長領域」用同樣的名字
  var DEFAULTS=['彩虹卡','塔羅','占星','八字','紫微斗數','易經','生命靈數','脈輪能量','元辰宮','風水擇日','能量調頻'];
  var MAX=10, LEN=12, OTHER='__other';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function clean(L){ var out=[]; (L||[]).forEach(function(c){ c=String(c==null?'':c).trim(); if(c && c.length<=LEN && out.indexOf(c)<0) out.push(c); }); return out; }
  function options(extra){ var L=DEFAULTS.slice(); clean(extra).forEach(function(c){ if(L.indexOf(c)<0) L.push(c); }); return L; }
  var CSS='.rwcat{font-family:inherit}'+
    '.rwcat-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}'+
    '.rwcat-tag{display:inline-flex;align-items:center;font-size:14px;color:#6E4F9E;background:#EAD9F2;border-radius:999px;padding:0 2px 0 13px;min-height:36px}'+
    '.rwcat-x{font:inherit;font-size:18px;line-height:1;color:#6E4F9E;background:none;border:0;width:34px;height:36px;border-radius:50%;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;margin-left:-2px}'+
    '.rwcat-x:hover{background:rgba(110,79,158,.12)}'+
    '.rwcat-none{font-size:13px;color:#9A8670;margin-bottom:8px}'+
    '.rwcat-sel,.rwcat-in{font:inherit;font-size:15px;color:#4A3A2A;background:#fff;border:1.5px solid #EFE3CE;border-radius:12px;min-height:44px;box-sizing:border-box;width:100%}'+
    '.rwcat-sel{padding:0 36px 0 12px;-webkit-appearance:none;appearance:none;cursor:pointer;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27 viewBox=%270 0 12 8%27%3E%3Cpath d=%27M1 1.5 6 6.5 11 1.5%27 fill=%27none%27 stroke=%27%238C7963%27 stroke-width=%271.8%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E") no-repeat right 13px center}'+
    '.rwcat-sel:disabled{opacity:.55;cursor:default}'+
    '.rwcat-in{padding:0 12px;flex:1;min-width:0;width:auto}'+
    '.rwcat-sel:focus,.rwcat-in:focus{outline:none;border-color:#B79AD6;box-shadow:0 0 0 3px rgba(183,154,214,.25)}'+
    '.rwcat-other{display:flex;gap:8px;align-items:center;margin-top:8px}.rwcat-other[hidden]{display:none}'+
    '.rwcat-btn{font:inherit;font-size:14px;font-weight:600;border-radius:12px;min-height:44px;padding:0 14px;cursor:pointer;white-space:nowrap;border:1.5px solid #6B4A33;background:#6B4A33;color:#FFFDF8}'+
    '.rwcat-btn.ghost{background:#fff;color:#6B4A33;border-color:#EFE3CE;font-weight:500}'+
    '.rwcat-btn:active,.rwcat-x:active{opacity:.7}'+
    '.rwcat-msg{font-size:12.5px;min-height:1.4em;margin-top:5px;color:#9A8670}';
  function css(){ if(document.getElementById('rwcat-css')) return; var s=document.createElement('style'); s.id='rwcat-css'; s.textContent=CSS; document.head.appendChild(s); }
  function mount(host,opt){
    css(); opt=opt||{};
    var box=document.createElement('div'); host.innerHTML=''; host.appendChild(box);   // 每次重新放一個，重複呼叫也不會重複綁定
    var val=clean(opt.value), busy=false, timer=null;
    function order(L){ var o=options(opt.extra); L=clean(L); return L.slice().sort(function(a,b){ var ia=o.indexOf(a), ib=o.indexOf(b); return (ia<0?999:ia)-(ib<0?999:ib); }); }
    val=order(val);
    function msg(t,c){ var m=box.querySelector('.rwcat-msg'); if(!m) return; m.textContent=t; m.style.color=c||'#9A8670'; clearTimeout(timer); if(c==='#4F8E6E') timer=setTimeout(function(){ if(m.textContent===t) m.textContent=''; },1600); }
    function draw(keepOther){
      var left=options(opt.extra).filter(function(c){ return val.indexOf(c)<0; }), full=val.length>=MAX;
      box.innerHTML='<div class="rwcat">'+
        (val.length?'<div class="rwcat-tags">'+val.map(function(c,i){ return '<span class="rwcat-tag">'+esc(c)+'<button type="button" class="rwcat-x" data-rwcat-rm="'+i+'" aria-label="拿掉「'+esc(c)+'」">×</button></span>'; }).join('')+'</div>':'<div class="rwcat-none">還沒選分類</div>')+
        '<select class="rwcat-sel" aria-label="新增分類"'+(full?' disabled':'')+'><option value="">'+(full?'最多 '+MAX+' 個分類':'＋ 新增分類（點這裡選）')+'</option>'+
          left.map(function(c){ return '<option value="'+esc(c)+'">'+esc(c)+'</option>'; }).join('')+'<option value="'+OTHER+'">其他（自己填）</option></select>'+
        '<div class="rwcat-other"'+(keepOther?'':' hidden')+'><input class="rwcat-in" maxlength="'+LEN+'" placeholder="輸入分類名稱，例：頌缽" aria-label="其他分類名稱"><button type="button" class="rwcat-btn" data-rwcat-add>加入</button><button type="button" class="rwcat-btn ghost" data-rwcat-cancel>取消</button></div>'+
        '<div class="rwcat-msg" aria-live="polite"></div></div>';
      var sel=box.querySelector('.rwcat-sel'), oth=box.querySelector('.rwcat-other'), inp=box.querySelector('.rwcat-in');
      sel.onchange=function(){ var v=sel.value; if(!v) return;
        if(v===OTHER){ sel.value=''; oth.hidden=false; msg(''); inp.focus(); return; }
        sel.value=''; set(val.concat([v])); };
      inp.onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); addOther(); } else if(e.key==='Escape'){ e.preventDefault(); oth.hidden=true; msg(''); sel.focus(); } };
      if(keepOther) inp.focus();
    }
    function addOther(){ var inp=box.querySelector('.rwcat-in'), v=String(inp&&inp.value||'').trim(); if(!v){ if(inp) inp.focus(); msg('請輸入分類名稱','#C0506A'); return; }
      if(val.indexOf(v)>=0){ msg('已經有「'+v+'」了','#C0506A'); return; }
      set(val.concat([v]),true); }
    function set(next,fromOther){
      if(busy) return; next=order(next);
      if(next.length>MAX){ msg('最多 '+MAX+' 個分類','#C0506A'); return; }
      busy=true; msg('儲存中…');
      Promise.resolve().then(function(){ return opt.save(next); }).then(function(){
        busy=false; val=next; draw(false); msg('✓ 已儲存（引路人介紹頁也會更新）','#4F8E6E'); if(opt.after) opt.after(val.slice());
      },function(e){ busy=false; msg((e&&e.message)||'存檔失敗','#C0506A'); if(!fromOther) draw(false); });
    }
    box.addEventListener('click',function(e){
      var rm=e.target.closest('[data-rwcat-rm]'); if(rm){ e.stopPropagation(); var i=+rm.getAttribute('data-rwcat-rm'), nx=val.slice(); nx.splice(i,1); set(nx); return; }
      if(e.target.closest('[data-rwcat-add]')){ e.stopPropagation(); addOther(); return; }
      if(e.target.closest('[data-rwcat-cancel]')){ e.stopPropagation(); box.querySelector('.rwcat-other').hidden=true; msg(''); return; }
    });
    draw(false);
    return {get:function(){ return val.slice(); }};
  }
  window.RWCats={mount:mount, DEFAULTS:DEFAULTS, options:options};
})();
