/* 彩之語：新手教學（用到才載；nav.js 的 rwTour）
   一步一步把畫面上的按鈕亮起來，旁邊一張小卡說明。找不到那個按鈕（例如電腦沒有下排）就跳過那一步，或改在畫面中間說明（fb:'center'）。
   會員（M）：新帳號第一次登入自動出現；會員中心「新手教學」、網址 #tour 可以再看。
   引路人（G）：第一次進引路人後台自動出現；引路人後台最下面「新手教學」可以再看。
   看完或按「略過」就記在這台裝置（localStorage：rw_tour_m_／rw_tour_g_＋帳號 id），不會再自己跳出來。
   要改說明文字，直接改下面的 M、G。 */
(function(){
  if(window.RWTour) return;
  var M=[
    {hero:1, t:'歡迎來到彩之語', d:'花 30 秒認識一下怎麼用。隨時可以按「略過」。'},
    {sel:'.rw-tab a[href="index.html"]', t:'首頁', d:'心靈小測驗、每日一抽、星座運勢，還有推薦給你的引路人。'},
    {sel:'.rw-tab a[href="tests.html"]', t:'免費測驗', d:'心靈導航、七大脈輪、生命靈數。測完會告訴你適合找哪一類的引路人。'},
    {sel:'.rw-tab a[data-draw]', t:'每日一抽', d:'每天抽一張彩虹卡，聽聽今天想對你說的話。'},
    {sel:'.rw-tab a[href="booking.html"]', t:'找引路人、預約', d:'看引路人的介紹，選好方案和時段就能預約，線上、實體都可以。'},
    {sel:'.rw-tab a[href="account.html"]', t:'會員中心', d:'訂單、課程、基本資料都在這裡。填好出生年月日，就能看每天的星座運勢。'},
    {sel:'.rw-nav .rw-burger', t:'選單', d:'首頁、測驗、引路人、每日一抽、星座運勢、會員中心，都在右上角這個選單裡。'},
    {sel:'#rw-bell', fb:'center', t:'通知', d:'預約成功、行程提醒、課程消息，都會出現在右上角的小鈴鐺。'},
    {sel:['#rw-chatb','[data-rw-chat-slot] .rw-chatb'], fb:'center', t:'私訊', d:'有問題可以直接私訊引路人，或彩之語官方。'},
    {sel:'#rw-modeb', t:'你也是引路人', d:'按右上角「⇄ 引路人」就會切換到引路人後台：看預約、回私訊、改設定。'},
    {hero:1, t:'準備好了！', d:'想再看一次，到「會員中心」點「新手教學」就可以。'}
  ];
  var G=[
    {hero:1, t:'歡迎使用引路人後台', d:'看預約、看客戶、回私訊、改設定都在這裡。花 20 秒帶你看一下。'},
    {sel:['.rw-tab [data-gtab="book"]','#g-dtabs [data-gt="book"]'], t:'預約', d:'一進來就是你的行程月曆：哪天有預約、還有哪些時段開放。'},
    {sel:'#g-bseg', t:'我的行程｜我的方案｜可預約時間', d:'按上面切換。先到「可預約時間」排好時段、「我的方案」設定價格，客人才約得到你喔。'},
    {sel:['.rw-tab [data-gtab="cust"]','#g-dtabs [data-gt="cust"]'], t:'客戶管理', d:'預約過你的客人都在這裡：下次什麼時候來、消費多少；點一位看明細、寫只有你看得到的備註。'},
    {sel:['.rw-tab [data-gtab="tx"]','#g-dtabs [data-gt="tx"]'], t:'交易', d:'「交易紀錄」是每一筆預約明細，時間過了記得確認客人有沒有來，紅色數字是還沒處理的；「報表」看營收統計。'},
    {sel:['.rw-tab [data-gtab="set"]','#g-dtabs [data-gt="set"]'], t:'設定', d:'上面切換「我的介紹｜服務地點｜接案上限」：大頭照、自我介紹、在哪裡服務、每月最多接幾小時；新手教學、登出也在這裡。'},
    {sel:'#rw-chatb', fb:'center', t:'私訊', d:'右上角 💬，上面可以切換「會員｜引路人」：客人傳給你的訊息在「引路人」那邊，紅色數字是還沒看的。'},
    {sel:'#rw-modeb', t:'切換會員／引路人', d:'按右上角「⇄ 會員」回到首頁（會員那邊）；在會員那邊按「⇄ 引路人」，就會回到這裡。'},
    {hero:1, t:'開始吧！', d:'想再看一次，到「設定」最下面點「新手教學」。'}
  ];
  var mask=null, hole, card, L=[], idx=0, KIND='member', lastFocus=null, oldOverflow='', raf=0;
  function css(){
    if(document.getElementById('tr-css')) return;
    var s=document.createElement('style'); s.id='tr-css'; s.textContent=
      '.tr-mask{position:fixed;inset:0;z-index:10060}.tr-mask[hidden]{display:none}'+
      '.tr-hole{position:fixed;border-radius:14px;box-shadow:0 0 0 200vmax rgba(43,31,20,.58);transition:left .28s ease,top .28s ease,width .28s ease,height .28s ease,border-radius .28s ease;pointer-events:none}'+
      '.tr-hole.ring{box-shadow:0 0 0 3px rgba(255,253,248,.95),0 0 0 200vmax rgba(43,31,20,.58)}'+
      '.tr-card{position:fixed;box-sizing:border-box;width:min(320px,calc(100vw - 24px));background:#FFFDF8;border-radius:18px;padding:18px 18px 14px;box-shadow:0 18px 44px -14px rgba(40,25,10,.55);font-family:"Noto Sans TC",sans-serif;color:#4A3A2A;transition:left .28s ease,top .28s ease}'+
      '.tr-card:focus{outline:none}'+
      '.tr-ar{position:absolute;width:14px;height:14px;background:#FFFDF8;transform:rotate(45deg);border-radius:2px}'+
      '.tr-hero{width:54px;height:54px;border-radius:50%;margin:2px auto 12px;background:conic-gradient(from 200deg,#F6C9B9,#F8DEAC,#CAE6C4,#BCE0E7,#D4CBED,#F1CCDB,#F6C9B9);display:flex;align-items:center;justify-content:center}'+
      '.tr-hero::after{content:"";width:34px;height:34px;border-radius:50%;background:#FFFDF8}'+
      '.tr-card.hero{text-align:center}'+
      '.tr-card h3{font-family:"Noto Serif TC",serif;font-size:18px;font-weight:700;color:#6B4A33;margin:0;line-height:1.4}'+
      '.tr-card p{font-size:14.5px;line-height:1.65;margin:6px 0 0;color:#5E4B37}'+
      '.tr-dots{display:flex;gap:5px;justify-content:center;margin:14px 0 2px}.tr-dots i{width:6px;height:6px;border-radius:50%;background:#E6D9C6}.tr-dots i.on{width:16px;border-radius:999px;background:linear-gradient(90deg,#EE9E86,#B0A2E4)}'+
      '.tr-btns{display:flex;align-items:center;gap:6px;margin-top:10px}'+
      '.tr-btns .sp{flex:1}'+
      '.tr-btns button{font:inherit;font-size:14.5px;min-height:44px;border-radius:999px;cursor:pointer;padding:0 14px;border:0;background:none;color:#8C7963}'+
      '.tr-btns .tr-next{background:#6B4A33;color:#fff;font-weight:600;padding:0 20px}'+
      '.tr-btns .tr-next:active,.tr-btns .tr-prev:active,.tr-btns .tr-skip:active{opacity:.7}'+
      '.tr-btns button:focus-visible{outline:2px solid #C9A7DE;outline-offset:2px}';
    document.head.appendChild(s);
  }
  function vis(el){ if(!el) return false; var r=el.getBoundingClientRect(); if(r.width<2||r.height<2) return false; var cs=getComputedStyle(el); if(cs.visibility==='hidden'||cs.display==='none') return false; return r.bottom>0 && r.top<innerHeight && r.right>0 && r.left<innerWidth; }
  function find(sel){ var A=[].concat(sel||[]); for(var i=0;i<A.length;i++){ var E=document.querySelectorAll(A[i]); for(var j=0;j<E.length;j++) if(vis(E[j])) return E[j]; } return null; }
  function key(){ var tk=window.rwMemberToken&&window.rwMemberToken(), id=(tk&&window.rwTokenSub)?window.rwTokenSub(tk):''; return 'rw_tour_'+(KIND==='guide'?'g':'m')+'_'+id; }
  function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function build(){
    if(mask) return; css();
    mask=document.createElement('div'); mask.className='tr-mask'; mask.hidden=true;
    mask.innerHTML='<div class="tr-hole"></div><div class="tr-card" role="dialog" aria-modal="true" aria-labelledby="tr-h" aria-describedby="tr-d" tabindex="-1"></div>';
    document.body.appendChild(mask); hole=mask.querySelector('.tr-hole'); card=mask.querySelector('.tr-card');
    card.addEventListener('click',function(e){
      if(e.target.closest('.tr-next')){ if(idx>=L.length-1) close(); else { idx++; draw(); } }
      else if(e.target.closest('.tr-prev')){ if(idx>0){ idx--; draw(); } }
      else if(e.target.closest('.tr-skip')) close();
    });
  }
  function start(kind){
    if(mask && !mask.hidden) return;   // 已經在跑
    KIND=kind==='guide'?'guide':'member';
    L=(KIND==='guide'?G:M).filter(function(s){ return !s.sel || s.fb==='center' || !!find(s.sel); });
    if(!L.length) return;
    build(); idx=0; lastFocus=document.activeElement;
    oldOverflow=document.body.style.overflow; document.body.style.overflow='hidden';
    mask.hidden=false;
    document.addEventListener('keydown',onKey); addEventListener('resize',later); addEventListener('scroll',later,true);
    draw();
  }
  function close(){
    try{ localStorage.setItem(key(),'1'); }catch(e){}
    if(!mask) return; mask.hidden=true; document.body.style.overflow=oldOverflow;
    document.removeEventListener('keydown',onKey); removeEventListener('resize',later); removeEventListener('scroll',later,true);
    if(lastFocus && lastFocus.focus) try{ lastFocus.focus({preventScroll:true}); }catch(e){}
  }
  function onKey(e){
    if(e.key==='Escape'){ e.preventDefault(); close(); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); card.querySelector('.tr-next').click(); }
    else if(e.key==='ArrowLeft'){ e.preventDefault(); if(idx>0){ idx--; draw(); } }
    else if(e.key==='Tab'){   // 鍵盤只在小卡裡面轉
      var B=[].slice.call(card.querySelectorAll('button')).filter(function(b){ return b.offsetParent; }); if(!B.length) return;
      var i=B.indexOf(document.activeElement); e.preventDefault(); B[(i+(e.shiftKey?-1:1)+B.length)%B.length].focus();
    }
  }
  function draw(){
    var s=L[idx], last=idx===L.length-1, n=L.length;
    card.classList.toggle('hero',!!s.hero);
    card.innerHTML='<span class="tr-ar" hidden></span>'+(s.hero?'<div class="tr-hero" aria-hidden="true"></div>':'')+
      '<h3 id="tr-h">'+esc(s.t)+'</h3><p id="tr-d">'+esc(s.d)+'</p>'+
      '<div class="tr-dots" aria-label="第 '+(idx+1)+' 步，共 '+n+' 步">'+L.map(function(_,i){ return '<i'+(i===idx?' class="on"':'')+'></i>'; }).join('')+'</div>'+
      '<div class="tr-btns">'+(last?'':'<button type="button" class="tr-skip">略過</button>')+'<span class="sp"></span>'+
      (idx>0?'<button type="button" class="tr-prev">上一步</button>':'')+'<button type="button" class="tr-next">'+(last?'開始使用':'下一步')+'</button></div>';
    place();
    var nb=card.querySelector('.tr-next'); try{ nb.focus({preventScroll:true}); }catch(e){}
  }
  function later(){ if(raf) return; raf=requestAnimationFrame(function(){ raf=0; if(mask && !mask.hidden) place(); }); }
  function place(){
    var s=L[idx], W=innerWidth, H=innerHeight, el=s.sel?find(s.sel):null;
    var cw=card.offsetWidth, ch=card.offsetHeight, ar=card.querySelector('.tr-ar');
    if(!el){   // 畫面中間說明
      hole.classList.remove('ring'); hole.style.cssText='left:'+W/2+'px;top:'+H/2+'px;width:0;height:0;border-radius:50%';
      card.style.left=Math.round((W-cw)/2)+'px'; card.style.top=Math.round(Math.max(12,(H-ch)/2))+'px'; return;
    }
    var r=el.getBoundingClientRect(), p=6, x=r.left-p, y=r.top-p, w=r.width+p*2, h=r.height+p*2;
    var round=Math.abs(w-h)<8;   // 圓的按鈕（小鈴鐺、私訊）就用圓框
    hole.classList.add('ring'); hole.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;border-radius:'+(round?'50%':'14px');
    var gap=14, top, below;
    if(H-(y+h) >= ch+gap+8){ top=y+h+gap; below=true; }
    else if(y >= ch+gap+8){ top=y-gap-ch; below=false; }
    else { top=Math.max(12,(H-ch)/2); below=null; }
    var cx=r.left+r.width/2, left=Math.min(Math.max(12,cx-cw/2),W-cw-12);
    card.style.left=Math.round(left)+'px'; card.style.top=Math.round(top)+'px';
    if(below!==null){ ar.hidden=false; ar.style.left=Math.round(Math.min(Math.max(16,cx-left-7),cw-30))+'px'; ar.style.top=below?'-6px':''; ar.style.bottom=below?'':'-6px'; }
  }
  window.RWTour={start:start, close:close};
})();
