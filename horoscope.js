/* 彩之語：每日星座運勢
   首頁分類「星座運勢」、選單的「星座運勢」、網址 #horo 都會打開（用到才載這個檔，nav.js 的 rwHoro）。
   會員登入、設定出生年月日才看得到：用出生年月日算出星座，打開直接看自己的；上面一排可以換星座看別人的。
   沒登入 → 請他登入／註冊；登入了還沒設定 → 在這裡直接填出生年月日（也可以在會員中心「基本資料」改）。
   出生年月日存在 customers.birthday（SQL：my_birthday、set_my_birthday）。
   每天 0 點換新：同一天、同一個星座，大家看到的都一樣（用「日期＋星座」挑下面的句子組合）。
   文字是彩之語自己寫的，要改說法直接改下面的句子就好。 */
(function(){
  if(window.RWHoro) return;
  var SIGNS=[
    {k:'aries',n:'牡羊座',g:'♈',d:'3/21–4/19',e:0},
    {k:'taurus',n:'金牛座',g:'♉',d:'4/20–5/20',e:1},
    {k:'gemini',n:'雙子座',g:'♊',d:'5/21–6/21',e:2},
    {k:'cancer',n:'巨蟹座',g:'♋',d:'6/22–7/22',e:3},
    {k:'leo',n:'獅子座',g:'♌',d:'7/23–8/22',e:0},
    {k:'virgo',n:'處女座',g:'♍',d:'8/23–9/22',e:1},
    {k:'libra',n:'天秤座',g:'♎',d:'9/23–10/23',e:2},
    {k:'scorpio',n:'天蠍座',g:'♏',d:'10/24–11/22',e:3},
    {k:'sagittarius',n:'射手座',g:'♐',d:'11/23–12/21',e:0},
    {k:'capricorn',n:'摩羯座',g:'♑',d:'12/22–1/19',e:1},
    {k:'aquarius',n:'水瓶座',g:'♒',d:'1/20–2/18',e:2},
    {k:'pisces',n:'雙魚座',g:'♓',d:'2/19–3/20',e:3}
  ];
  // 四象：火、土、風、水（顏色跟彩虹卡同一組）
  var ELEM=[
    {n:'火象',c:'#EE9E86',d:'#B4583E',bg:'#FBE1D8',pair:[0,2]},
    {n:'土象',c:'#E9BC5C',d:'#8F6A16',bg:'#FBEFCF',pair:[1,3]},
    {n:'風象',c:'#86C9DA',d:'#3C7C8E',bg:'#DAEFF5',pair:[2,0]},
    {n:'水象',c:'#B0A2E4',d:'#6E4F9E',bg:'#E9E3F9',pair:[3,1]}
  ];
  var COLORS=[['紅色','勇氣','#EE9E86'],['橙色','喜悅','#F3B07C'],['黃色','自信','#F2C56E'],['綠色','成長','#9FD49A'],['藍色','平靜','#86C9DA'],['靛色','洞察','#8FA6DE'],['紫色','連結','#B0A2E4']];
  var TIMES=['早上 7–9 點','上午 9–11 點','中午 11–1 點','下午 1–3 點','下午 3–5 點','傍晚 5–7 點','晚上 7–9 點','晚上 9–11 點'];
  // 今日一句（看整體運勢：0＝放慢、1＝平穩、2＝順）
  var HEAD=[
    ['今天適合放慢，好好照顧自己','有點累也沒關係，先休息再出發','少一點計較，多一點對自己溫柔','不順的事先放一放，明天會更好','今天把期待放低，反而輕鬆','情緒來了就讓它來，不用急著趕走','先顧好自己，再顧別人','小小卡關，是提醒你換個方法'],
    ['穩穩地走，今天就很好','不急，照自己的步調來','平凡的一天，也藏著小小驚喜','先把眼前的小事做好，就是進步','今天適合整理，給心裡多一點空間','聽聽自己的聲音，答案就在心裡','慢一點也沒關係，方向對就好','留一點時間給自己，充充電'],
    ['今天的你特別有光，想做的事就去做吧','順風的一天，把握想推進的那件事','好消息正在路上，保持期待','你的熱情會感染身邊的人','今天適合踏出新的一步','心裡想的，今天說出口會很順','能量飽滿，適合處理拖了很久的事','對的人、對的事，會自然靠近你']
  ];
  var OPEN=[
    ['今天能量稍微低一點，容易覺得累或心情悶，記得給自己喘口氣。','今天事情可能不太照計畫走，先別急著自責，調整一下就好。','今天比較容易想太多，試著把注意力拉回眼前。','今天適合守，不適合衝，重要的決定可以晚一點再做。'],
    ['今天整體平穩，沒有大起大落，按部就班就能完成計畫。','今天適合把注意力放在手邊的事，一件一件來，會越做越順。','今天心情起伏不大，是整理生活、補充能量的好時機。','今天可能有些小變動，保持一點彈性，就不會被打亂。'],
    ['今天整體運勢很不錯，做起事來比平常順手，想法也特別清楚。','今天精神好、反應快，很多事情會比你想的還順利。','今天容易遇到願意幫忙的人，有需要就大方開口。','今天直覺很準，第一個念頭往往就是對的。']
  ];
  var TIP=[
    ['你的行動力是今天最大的武器，說話前先停一秒，會更圓滿。','熱情很好，也記得留點耐心給慢一點的人。','想到就去做的你，今天可以先從最小的一步開始。'],
    ['你一向踏實，今天也別忘了誇誇自己。','穩定是你的強項，偶爾換個新做法，會有意外收穫。','把待辦寫下來，你會發現其實沒有那麼多。'],
    ['你的好點子很多，今天挑一個真的去試試。','跟朋友聊聊天，會帶給你新的靈感。','想法轉得快的你，今天適合先專心做完一件事。'],
    ['你的感受很細膩，今天也要記得照顧自己的心情。','相信你的直覺，它比你以為的還要準。','別把別人的情緒都扛在身上，你可以溫柔，也可以有界線。']
  ];
  var AREA=[
    {k:'love',n:'愛情',L:[
      ['感情上容易有小誤會，有話直說會比猜來猜去好。','今天比較需要自己的空間，跟對方說一聲就好。','別拿別人的感情來比較，你們有自己的步調。','心情不好時先別做決定，睡一覺再說。'],
      ['感情平穩，多一句關心，就能讓關係更靠近。','不用急著要答案，慢慢相處會更清楚。','跟重要的人好好吃頓飯，聊聊最近的心情。','偶爾說聲謝謝，對方會很開心。'],
      ['感情甜甜的，單身的人可能會遇到聊得來的對象。','有伴的人適合一起做點小事，簡單就很幸福。','主動傳個訊息，會換來暖暖的回應。','今天你的魅力特別明顯，自然地做自己就好。']]},
    {k:'work',n:'工作',L:[
      ['工作上容易分心，試著一次只做一件事。','別把所有事都攬在身上，該拒絕就拒絕。','今天不適合硬碰硬，換個說法會更好溝通。','累了就起來走走、喝杯水，回來效率更好。'],
      ['工作上按部就班就好，細節多檢查一次。','先處理最重要的一件事，其他的慢慢來。','遇到不懂的地方，開口問會比自己摸索快。','適合整理桌面和資料，心也會跟著清爽。'],
      ['工作效率高，適合推進重要的案子或提出想法。','你的努力會被看見，大方接受別人的肯定。','適合學新東西，今天吸收得特別快。','跟同事合作很順，一起完成會更有成就感。']]},
    {k:'money',n:'財運',L:[
      ['今天容易衝動消費，結帳前多想三秒。','借錢、投資的事先緩一緩。','錢包、卡片收好，出門前檢查一下。','花在讓自己開心的小事上就好，大筆支出改天再說。'],
      ['財運平穩，照預算花錢就很安心。','想買的東西先放購物車，明天還想要再買。','小錢也值得記帳，你會更清楚錢去了哪裡。','適合把該繳的費用整理一下。'],
      ['財運不錯，可能有意外的小收入或小好康。','適合看看自己的存錢計畫，會有新想法。','用心準備的事，會帶來實際的回報。','今天買東西容易買到划算的。']]}
  ];
  var ACT=['出門前對鏡子裡的自己笑一下','喝一杯溫水，深呼吸三次','寫下今天值得感謝的一件事','傳訊息給好久沒聯絡的朋友','午休時離開座位，走一走','整理包包或桌面五分鐘','睡前放下手機十分鐘','聽一首喜歡的歌','給自己買一點小點心','稱讚身邊的一個人','今天早點睡，讓身體好好休息','抬頭看看天空，發呆一分鐘','把一件拖著的小事做完','帶一樣幸運色的小東西出門','對自己說：「我已經很努力了」','睡前泡個腳，放鬆一下'];
  var WD='日一二三四五六';
  // 連資料庫（首頁沒有載 supabase-js，直接打 REST；登入過期才載 supabase-js 換新的登入）
  var SU=window.SUPA||{url:'https://awqvsddsizqzttzzalps.supabase.co',key:'sb_publishable_N7B18U5LAhJOTsC9ToM87w_DVbz_fEG'};
  function p2(n){ return (n<10?'0':'')+n; }
  function ymd(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function hash(s){ var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  function rng(seed){ return function(){ seed=(seed+0x6D2B79F5)|0; var t=Math.imul(seed^(seed>>>15),1|seed); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
  function pick(r,L){ return L[Math.floor(r()*L.length)]; }
  function lvl(st){ return st<=2?0:st===3?1:2; }
  function clamp(n){ return Math.max(2,Math.min(5,n)); }
  // 某一天、某個星座的運勢（同一天同一個星座一定一樣）
  function fortune(si,day){
    var s=SIGNS[si], r=rng(hash(day+'|'+s.k));
    var all=pick(r,[2,3,3,4,4,4,5,5]);
    var areas=AREA.map(function(a){ var st=clamp(all+pick(r,[-1,0,0,1])); return {n:a.n,st:st,t:pick(r,a.L[lvl(st)])}; });
    var el=ELEM[s.e], mates=SIGNS.filter(function(x,i){ return i!==si && el.pair.indexOf(x.e)>=0; });
    return {all:all, head:pick(r,HEAD[lvl(all)]), text:pick(r,OPEN[lvl(all)])+pick(r,TIP[s.e]), areas:areas,
      color:pick(r,COLORS), num:1+Math.floor(r()*9), time:pick(r,TIMES), mate:pick(r,mates), act:pick(r,ACT)};
  }
  function stars(n,c){ var h=''; for(var i=1;i<=5;i++) h+='<i'+(i<=n?' class="on"':'')+'>★</i>'; return '<span class="hr-st" style="--d:'+c+'" role="img" aria-label="5 顆星中的 '+n+' 顆">'+h+'</span>'; }
  function glyph(s){ return '<span class="hr-gl" aria-hidden="true">'+s.g+'︎</span>'; }
  // 出生年月日（YYYY-MM-DD）→ 第幾個星座（每個月從這一天開始換下一個星座）
  var START=[20,19,21,20,21,22,23,23,23,24,23,22];
  function signOf(b){ var m=+String(b).slice(5,7), d=+String(b).slice(8,10); if(!(m>=1&&m<=12&&d>=1)) return -1; return d>=START[m-1]?(m+9)%12:(m+8)%12; }
  function today(){ return ymd(new Date()); }
  function stored(){ try{ var raw=localStorage.getItem('sb-awqvsddsizqzttzzalps-auth-token'); if(!raw){ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)){ raw=localStorage.getItem(k); break; } } } var o=raw?JSON.parse(raw):null; return o&&(o.currentSession||o); }catch(e){ return null; } }
  function token(){ return new Promise(function(res){
    var t=window.rwMemberToken&&window.rwMemberToken(); if(t) return res(t);
    var s=stored(); if(!s || !s.refresh_token) return res(null);
    function go(){ try{ var c=(window.db&&window.db.auth)?window.db:(window._rwHoroDb||(window._rwHoroDb=window.supabase.createClient(SU.url,SU.key))); c.auth.getSession().then(function(r){ var x=r&&r.data&&r.data.session; res(x?x.access_token:null); },function(){ res(null); }); }catch(e){ res(null); } }
    if((window.db&&window.db.auth) || (window.supabase&&window.supabase.createClient)) return go();
    var sc=document.createElement('script'); sc.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload=go; sc.onerror=function(){ res(null); }; document.head.appendChild(sc);
  }); }
  function rpc(tk,name,args){ return fetch(SU.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:SU.key,Authorization:'Bearer '+tk,'Content-Type':'application/json'},body:JSON.stringify(args||{})}).then(function(r){ return r.text().then(function(t){ var d=null; try{ d=t?JSON.parse(t):null; }catch(e){ d=t; } if(!r.ok) throw new Error((d&&d.message)||'讀取失敗'); return d; }); }); }

  var CSS='.hr-mask{position:fixed;inset:0;z-index:400;background:linear-gradient(160deg,rgba(248,217,203,.97),rgba(248,232,196,.97) 25%,rgba(218,238,214,.97) 50%,rgba(214,232,242,.97) 75%,rgba(229,222,247,.97));-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-family:"Noto Sans TC",sans-serif;color:#4A3A2A;-webkit-tap-highlight-color:transparent}'+
    '.hr-mask[hidden]{display:none}'+
    '.hr-wrap{max-width:400px;margin:0 auto;padding:max(14px,env(safe-area-inset-top)) 18px calc(28px + env(safe-area-inset-bottom));box-sizing:border-box;display:flex;flex-direction:column;gap:12px}'+
    '.hr-top{display:flex;align-items:center;justify-content:space-between}'+
    '.hr-top b{font-family:"Noto Serif TC",serif;font-size:18px;font-weight:600;letter-spacing:.04em}.hr-top small{font-size:12.5px;margin-left:8px;font-family:"Noto Sans TC",sans-serif;font-weight:400;letter-spacing:0}'+
    '.hr-x{width:44px;height:44px;border:0;background:rgba(255,253,248,.7);color:#6B4F35;border-radius:50%;font-size:24px;line-height:1;cursor:pointer;margin-right:-4px}'+
    '.hr-gl{font-family:"Apple Symbols","Segoe UI Symbol","Noto Sans Symbols","Noto Sans Symbols 2","DejaVu Sans",sans-serif;font-style:normal;line-height:1}'+
    /* 還沒登入／還沒設定出生年月日 */
    '.hr-gate{background:#FFFDF8;border:1px solid #EFE3CE;border-radius:22px;box-shadow:0 18px 40px -22px rgba(40,25,10,.45);padding:24px 20px 22px;text-align:center}'+
    '.hr-zs{display:grid;grid-template-columns:repeat(6,auto);justify-content:center;gap:4px 12px;margin:0 auto 14px}.hr-zs .hr-gl{font-size:19px;color:var(--d)}'+
    '.hr-gate h3{margin:0 0 6px;font-family:"Noto Serif TC",serif;font-size:20px;font-weight:600;line-height:1.45}'+
    '.hr-gate p{margin:0 0 16px;font-size:14px;line-height:1.75;color:#5E4B37}'+
    '.hr-bd{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:#4A3A2A;background:#FBF6EC;border:1.5px solid #EFE3CE;border-radius:12px;min-height:48px;padding:0 14px;margin:0 0 6px;text-align:center;outline:none}'+
    '.hr-bd:focus{border-color:#C9A7DE;background:#fff}'+
    '.hr-bs{min-height:22px;font-size:13.5px;color:#6E4F9E;margin-bottom:10px}'+
    '.hr-msg{min-height:20px;font-size:13px;color:#C0506A;margin-top:6px}'+
    '.hr-gate .hr-ok{width:100%}.hr-ok[disabled]{opacity:.5;cursor:default}'+
    '.hr-wait{text-align:center;font-size:14px;color:#8C7963;padding:40px 0}'+
    /* 換星座：左右滑的一排 */
    '.hr-row{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;margin:0 -18px;padding:2px 18px 4px;scroll-padding:0 18px}.hr-row::-webkit-scrollbar{display:none}'+
    '.hr-ch{flex:none;font:inherit;font-size:13.5px;color:#5E4B37;background:rgba(255,253,248,.75);border:1px solid #EFE3CE;border-radius:999px;min-height:40px;padding:0 13px 0 10px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap}'+
    '.hr-ch .hr-gl{font-size:15px;color:var(--d)}.hr-ch.on{background:#6B4A33;border-color:#6B4A33;color:#FFFDF8;font-weight:600}.hr-ch.on .hr-gl{color:#FFFDF8}'+
    /* 今天的運勢 */
    '.hr-card{background:#FFFDF8;border:1px solid #EFE3CE;border-radius:22px;box-shadow:0 18px 40px -22px rgba(40,25,10,.45);overflow:hidden;position:relative}'+
    '.hr-band{height:8px;background:var(--c)}'+
    '.hr-in{padding:18px 20px 20px}'+
    '.hr-who{display:flex;align-items:center;gap:13px}'+
    '.hr-sym{width:54px;height:54px;flex:none;border-radius:50%;background:var(--bg);border:1.5px solid var(--c);display:flex;align-items:center;justify-content:center}.hr-sym .hr-gl{font-size:28px;color:var(--d)}'+
    '.hr-nm{font-family:"Noto Serif TC",serif;font-size:21px;font-weight:600;line-height:1.3}.hr-nm small{display:block;font-family:"Noto Sans TC",sans-serif;font-size:12px;font-weight:400;color:#8C7963;margin-top:1px}'+
    '.hr-nm small.hr-me{color:var(--d);font-weight:600}'+
    '.hr-all{margin-left:auto;text-align:right;font-size:11.5px;color:#8C7963}.hr-all .hr-st{display:block;margin-top:2px;font-size:17px}'+
    '.hr-st i{font-style:normal;color:#E8DCC8;letter-spacing:1px}.hr-st i.on{color:var(--d)}'+
    '.hr-head{font-family:"Noto Serif TC",serif;font-size:19px;line-height:1.55;font-weight:600;margin:16px 0 6px}'+
    '.hr-txt{font-size:14.5px;line-height:1.75;color:#5E4B37;margin:0}'+
    '.hr-ars{margin-top:14px;border-top:1px dashed #E6D7BF}'+
    '.hr-ar{padding:11px 0;border-bottom:1px dashed #E6D7BF}.hr-ar:last-child{border-bottom:0;padding-bottom:2px}'+
    '.hr-ar-h{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600}.hr-ar-h .hr-st{font-size:14px}'+
    '.hr-ar p{margin:3px 0 0;font-size:13.5px;line-height:1.65;color:#5E4B37}'+
    '.hr-lk{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
    '.hr-lc{background:rgba(255,253,248,.88);border:1px solid #EFE3CE;border-radius:14px;padding:10px 12px}'+
    '.hr-lc small{display:block;font-size:11.5px;color:#8C7963;margin-bottom:2px}.hr-lc b{font-size:15px;font-weight:600;display:flex;align-items:center;gap:6px}'+
    '.hr-dot{width:13px;height:13px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(74,58,42,.12)}'+
    '.hr-lc .hr-gl{font-size:15px;color:#8C7963}'+
    '.hr-try{background:rgba(255,253,248,.88);border:1px dashed var(--c);border-radius:14px;padding:11px 14px;font-size:14px;line-height:1.6;color:#5E4B37}.hr-try b{display:block;font-size:11.5px;color:#8C7963;font-weight:500;margin-bottom:1px}'+
    '.hr-btns{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:2px}'+
    '.hr-ok{font:inherit;font-size:15.5px;font-weight:600;color:#FFFDF8;background:#6B4A33;box-shadow:0 8px 20px -10px rgba(74,58,42,.6);border:0;border-radius:999px;min-height:48px;padding:0 30px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;min-width:220px;box-sizing:border-box}'+
    '.hr-link{font:inherit;font-size:13.5px;color:#5E4B37;background:none;border:0;min-height:44px;padding:0 10px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;display:inline-flex;align-items:center}'+
    '.hr-note{text-align:center;font-size:11.5px;color:#8C7963;line-height:1.6}'+
    '.hr-ok:active,.hr-link:active,.hr-x:active,.hr-ch:active{opacity:.7}'+
    '.hr-ok:focus-visible,.hr-link:focus-visible,.hr-x:focus-visible,.hr-ch:focus-visible{outline:2px solid #6B4A33;outline-offset:3px}'+
    '@media (min-width:769px){.hr-wrap{padding-top:28px}}';
  var mask=null, lastFocus=null, MINE=-1;
  function css(){ if(document.getElementById('hr-css')) return; var s=document.createElement('style'); s.id='hr-css'; s.textContent=CSS; document.head.appendChild(s); }
  function onKey(e){ if(e.key==='Escape') close(); }
  function close(){
    if(!mask || mask.hidden) return;
    mask.hidden=true; document.body.style.overflow=''; document.removeEventListener('keydown',onKey);
    if(location.hash==='#horo' && history.replaceState) history.replaceState(null,'',location.pathname+location.search);
    if(lastFocus && lastFocus.focus) try{ lastFocus.focus(); }catch(e){}
  }
  function head(){ var d=new Date(); return '<div class="hr-top"><b>星座運勢<small>'+(d.getMonth()+1)+'/'+d.getDate()+'（'+WD.charAt(d.getDay())+'）</small></b><button type="button" class="hr-x" data-hr-x aria-label="關閉">×</button></div>'; }
  function zs(){ return '<div class="hr-zs" aria-hidden="true">'+SIGNS.map(function(s){ return '<span style="--d:'+ELEM[s.e].d+'">'+glyph(s)+'</span>'; }).join('')+'</div>'; }
  function drawWait(){ mask.innerHTML='<div class="hr-wrap">'+head()+'<div class="hr-wait">載入中…</div></div>'; }
  // 還沒登入：請他登入／註冊（登入後回到這頁並打開星座運勢）
  function drawLogin(){
    var next=(location.pathname.split('/').pop()||'index.html')+location.search+'#horo';
    mask.innerHTML='<div class="hr-wrap">'+head()+
      '<div class="hr-gate">'+zs()+'<h3>登入會員，看你的星座運勢</h3><p>登入並設定出生年月日，<br>每天幫你看今天的整體、愛情、工作和財運。<br>註冊免費。</p>'+
      '<a class="hr-ok" href="account.html?next='+encodeURIComponent(next)+'">登入／註冊會員</a></div>'+
      '<div class="hr-btns"><button type="button" class="hr-link" data-hr-x>先不要</button></div></div>';
  }
  // 登入了、還沒設定出生年月日：直接在這裡填
  function drawBday(tk){
    mask.innerHTML='<div class="hr-wrap">'+head()+
      '<div class="hr-gate">'+zs()+'<h3>先設定你的出生年月日</h3><p>設定好就會幫你算出星座，<br>以後打開直接看今天的運勢。<br><small style="font-size:12.5px;color:#8C7963">可以在會員中心「基本資料」修改</small></p>'+
      '<input type="date" class="hr-bd" id="hr-bd" aria-label="出生年月日" min="1900-01-01" max="'+today()+'">'+
      '<div class="hr-bs" id="hr-bs" aria-live="polite"></div>'+
      '<button type="button" class="hr-ok" id="hr-bd-go" disabled>儲存，看今天的運勢</button><div class="hr-msg" id="hr-msg" role="alert"></div></div>'+
      '<div class="hr-btns"><button type="button" class="hr-link" data-hr-x>先不要</button></div></div>';
    var inp=mask.querySelector('#hr-bd'), go=mask.querySelector('#hr-bd-go'), bs=mask.querySelector('#hr-bs'), msg=mask.querySelector('#hr-msg');
    function ok(){ var v=inp.value; return /^\d{4}-\d{2}-\d{2}$/.test(v) && v>='1900-01-01' && v<=today(); }
    function upd(){ var si=ok()?signOf(inp.value):-1; bs.textContent=si>=0?'你是'+SIGNS[si].n+'（'+SIGNS[si].d+'）':''; go.disabled=si<0; msg.textContent=''; }
    inp.addEventListener('input',upd); inp.addEventListener('change',upd);
    go.onclick=function(){ if(!ok()) return; var v=inp.value; go.disabled=true; go.textContent='儲存中…';
      rpc(tk,'set_my_birthday',{p_birthday:v}).then(function(){ MINE=signOf(v); drawSign(MINE); mask.scrollTop=0; },function(e){ go.disabled=false; go.textContent='儲存，看今天的運勢'; msg.textContent='沒有存成功：'+String((e&&e.message)||'請稍後再試').slice(0,60); }); };
  }
  // 今天的運勢
  function drawSign(si){
    var s=SIGNS[si], el=ELEM[s.e], f=fortune(si,ymd(new Date()));
    mask.innerHTML='<div class="hr-wrap" style="--c:'+el.c+';--d:'+el.d+';--bg:'+el.bg+'">'+head()+
      '<div class="hr-row" role="tablist" aria-label="換星座">'+SIGNS.map(function(x,i){ return '<button type="button" role="tab" aria-selected="'+(i===si)+'" class="hr-ch'+(i===si?' on':'')+'" data-hr-sign="'+i+'" style="--d:'+ELEM[x.e].d+'">'+glyph(x)+x.n+'</button>'; }).join('')+'</div>'+
      '<div class="hr-card" aria-live="polite"><div class="hr-band"></div><div class="hr-in">'+
        '<div class="hr-who"><span class="hr-sym">'+glyph(s)+'</span><div class="hr-nm">'+s.n+(si===MINE?'<small class="hr-me">你的星座</small>':'')+'<small>'+s.d+'・'+el.n+'星座</small></div><div class="hr-all">整體運勢'+stars(f.all,el.d)+'</div></div>'+
        '<div class="hr-head">'+esc(f.head)+'</div>'+
        '<p class="hr-txt">'+esc(f.text)+'</p>'+
        '<div class="hr-ars">'+f.areas.map(function(a){ return '<div class="hr-ar"><div class="hr-ar-h">'+a.n+stars(a.st,el.d)+'</div><p>'+esc(a.t)+'</p></div>'; }).join('')+'</div>'+
      '</div></div>'+
      '<div class="hr-lk">'+
        '<div class="hr-lc"><small>幸運色</small><b><span class="hr-dot" style="background:'+f.color[2]+'"></span>'+f.color[0]+'<span style="font-size:12px;font-weight:400;color:#8C7963">・'+f.color[1]+'</span></b></div>'+
        '<div class="hr-lc"><small>幸運數字</small><b>'+f.num+'</b></div>'+
        '<div class="hr-lc"><small>幸運時段</small><b>'+f.time+'</b></div>'+
        '<div class="hr-lc"><small>速配星座</small><b>'+glyph(f.mate)+f.mate.n+'</b></div>'+
      '</div>'+
      '<div class="hr-try"><b>今天試試</b>'+esc(f.act)+'</div>'+
      '<div class="hr-btns"><button type="button" class="hr-ok" data-hr-draw>抽一張今天的彩虹卡</button><a class="hr-link" href="booking.html#pick">想好好聊聊？找引路人</a></div>'+
      '<div class="hr-note">每天 0 點更新・內容僅供參考<br>願你今天也被溫柔對待</div></div>';
    var on=mask.querySelector('.hr-ch.on'); if(on){ var row=on.parentNode; row.scrollLeft=on.offsetLeft-row.clientWidth/2+on.offsetWidth/2; }
  }
  function open(){
    css(); lastFocus=document.activeElement;
    if(!mask){ mask=document.createElement('div'); mask.className='hr-mask'; mask.hidden=true; mask.setAttribute('role','dialog'); mask.setAttribute('aria-modal','true'); mask.setAttribute('aria-label','星座運勢');
      mask.addEventListener('click',function(e){
        if(e.target===mask || e.target.closest('[data-hr-x]')){ close(); return; }
        var b=e.target.closest('[data-hr-sign]'); if(b){ drawSign(+b.getAttribute('data-hr-sign')); return; }
        if(e.target.closest('[data-hr-draw]')){ close(); if(window.rwDraw) window.rwDraw(); }
      });
      document.body.appendChild(mask); }
    drawWait();
    mask.hidden=false; mask.scrollTop=0; document.body.style.overflow='hidden'; document.addEventListener('keydown',onKey);
    var f=mask.querySelector('.hr-x'); if(f) setTimeout(function(){ try{ f.focus({preventScroll:true}); }catch(e){} },50);
    // 會員才看得到：沒登入 → 登入；沒設定出生年月日 → 先設定；有 → 直接看自己的星座
    token().then(function(tk){
      if(mask.hidden) return;
      if(!tk){ drawLogin(); return; }
      return rpc(tk,'my_birthday').then(function(b){ return b; },function(){ return null; }).then(function(b){
        if(mask.hidden) return;
        var si=b?signOf(b):-1; if(si<0){ MINE=-1; drawBday(tk); return; }
        MINE=si; drawSign(si);
      });
    });
  }
  window.RWHoro={open:open, close:close, signs:SIGNS, fortune:fortune};
})();
