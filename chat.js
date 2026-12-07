/* 彩之語：私訊（會員 ↔ 預約過的引路人、會員 ↔ 彩之語官方）
   右上角 💬（nav.js）；引路人帳號上面多一排「會員｜引路人」可以切換：會員＝跟預約過的引路人聊，引路人＝客人傳來的訊息
   會員的清單、引路人的「引路人」那邊，最上面都固定是「彩之語 官方」（會員不用預約過也能傳）
   後台（admin.html）右上角 💬 用 role:'admin' 打開，上面切換「會員｜引路人」（role 'admin'／'admin_g'）
   網址 #chat、#chat=<引路人 id>、#chat=official（會員）、#gchat（引路人）
   資料：SQL my_chat_threads／my_chat_messages／send_my_chat（會員）、guide_chat_threads／guide_chat_messages／guide_send_chat（引路人）、
         my_official_*／send_my_official（會員↔官方）、guide_official_*／guide_send_official（引路人↔官方）、
         admin_official_*／admin_send_official（後台↔會員）、admin_guide_*／admin_send_guide（後台↔引路人）、admin_chat_unread
   打開對話就算已讀；開著的時候每幾秒看一次有沒有新訊息 */
(function(){
  if(window.RWChat) return;
  var WD='日一二三四五六';
  function p2(n){ return (n<10?'0':'')+n; }
  function esc(s){ return (s==null?'':String(s)).replace(/[&<>"]/g,function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]; }); }
  function tok(){ return window.rwMemberToken?window.rwMemberToken():null; }
  function rpc(name,args){
    return new Promise(function(res,rej){
      var go=function(){ fetch(window.SUPA.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+(tok()||window.SUPA.key),'Content-Type':'application/json'},body:JSON.stringify(args||{})})
        .then(function(r){ return r.text().then(function(t){ var d=null; try{ d=t?JSON.parse(t):null; }catch(e){} if(!r.ok){ var m=(d&&(d.message||d.hint))||'連線失敗'; if(/could not find the function/i.test(m)) m='私訊功能還沒開通（請官方更新系統）'; rej(new Error(m)); } else res(d); }); })
        .catch(function(){ rej(new Error('連線失敗，請稍後再試')); }); };
      if(window.SUPA) go(); else if(window.rwWithSupa) rwWithSupa(go); else rej(new Error('連線失敗'));
    });
  }
  function hm(s){ var d=new Date(s); return isNaN(d)?'':p2(d.getHours())+':'+p2(d.getMinutes()); }
  function dayLabel(s){ var d=new Date(s); if(isNaN(d)) return ''; var t=new Date(), y=new Date(t.getFullYear(),t.getMonth(),t.getDate()-1);
    if(d.toDateString()===t.toDateString()) return '今天'; if(d.toDateString()===y.toDateString()) return '昨天';
    return (d.getMonth()+1)+'/'+d.getDate()+'（'+WD.charAt(d.getDay())+'）'; }
  function when(s){ if(!s) return ''; var d=new Date(s), t=new Date(); if(d.toDateString()===t.toDateString()) return hm(s); return (d.getMonth()+1)+'/'+d.getDate(); }
  var CSS='.ch-mask{position:fixed;inset:0;z-index:420;background:rgba(52,38,26,.35)}.ch-mask[hidden]{display:none}'+
    '.ch-box{position:absolute;inset:0;background:#FAF4EA;display:flex;flex-direction:column;font-family:"Noto Sans TC",sans-serif;color:#4A3A2A}'+
    '@media(min-width:700px){.ch-mask{background:rgba(52,38,26,.18)}.ch-box{inset:auto 20px 20px auto;width:390px;height:min(640px,calc(100vh - 40px));border-radius:20px;box-shadow:0 20px 50px -20px rgba(40,25,10,.5);overflow:hidden}}'+
    '.ch-h{flex:none;display:flex;align-items:center;gap:6px;padding:calc(6px + env(safe-area-inset-top)) 6px 6px 10px;background:#FFFDF8;border-bottom:1px solid #EFE3CE;min-height:56px;box-sizing:border-box}'+
    '.ch-back{font:inherit;font-size:15px;font-weight:500;color:#6B4A33;background:none;border:0;min-height:44px;padding:0 6px;cursor:pointer}'+
    '.ch-t{flex:1;min-width:0;font-family:"Noto Serif TC",serif;font-size:17px;font-weight:600;color:#6B4A33;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.ch-t small{display:block;font-family:"Noto Sans TC",sans-serif;font-size:11.5px;font-weight:400;color:#8C7963}'+
    'button.ch-t{display:block;text-align:left;background:none;border:0;padding:4px 0;cursor:pointer;-webkit-tap-highlight-color:transparent}button.ch-t:active{opacity:.6}button.ch-t:hover small{text-decoration:underline}'+
    /* 跳出來的框（引路人介紹／客戶資料）：蓋在聊天室上面，關掉就回到聊天 */
    '.ch-sm{position:absolute;inset:0;z-index:5;background:rgba(60,45,30,.35);display:flex;align-items:flex-end}'+
    '.ch-sh{width:100%;max-height:86%;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#FFFDF8;border-radius:20px 20px 0 0;padding:12px 18px calc(28px + env(safe-area-inset-bottom));box-sizing:border-box;animation:chUp .22s ease-out}'+
    '@keyframes chUp{from{transform:translateY(28px);opacity:.5}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.ch-sh{animation:none}}'+
    '.ch-sh-h{display:flex;align-items:center;justify-content:space-between;margin:0 -8px 4px 0}.ch-sh-h b{font-family:"Noto Serif TC",serif;font-size:17px;font-weight:600;color:#6B4A33}'+
    '.ch-pf{display:flex;align-items:center;gap:14px;margin:6px 0 12px}.ch-pf .ch-av{width:64px;height:64px}.ch-pf .ch-av span{width:56px;height:56px;font-size:22px}'+
    '.ch-pf-n{font-family:"Noto Serif TC",serif;font-size:20px;font-weight:600;color:#6B4A33;line-height:1.3}.ch-pf-n .o{font-family:"Noto Sans TC",sans-serif;font-size:13px;font-weight:400;color:#76624C}.ch-pf-s{font-size:12.5px;color:#76624C;margin-top:3px;line-height:1.5}'+
    '.ch-pf-nr{display:flex;align-items:center;gap:2px;min-width:0}.ch-pf-nr .ch-pf-n{min-width:0;overflow-wrap:anywhere}'+
    '.ch-ed{flex:none;width:44px;height:44px;margin:-8px 0;border:0;background:none;border-radius:50%;font-size:17px;color:#8C7963;cursor:pointer}.ch-ed:active{background:#F1E9DC}'+
    '.ch-nmin{width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:#4A3A2A;background:#fff;border:1px solid #C9B2E0;border-radius:10px;padding:8px 10px;outline:none;box-shadow:0 0 0 2px #EFE6F8}'+
    '.ch-tags{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.ch-tags span{font-size:12.5px;color:#6B4A33;background:#F1E9DC;border-radius:999px;padding:4px 11px}'+
    '.ch-intro{font-size:14px;line-height:1.75;color:#4A3A2A;white-space:pre-wrap;word-break:break-word;background:#FBF6EC;border:1px solid #EFE3CE;border-radius:14px;padding:12px 14px;margin:0 0 10px}'+
    '.ch-lab{font-size:12.5px;font-weight:600;color:#76624C;margin:14px 0 4px}'+
    '.ch-kv{display:flex;justify-content:space-between;gap:14px;font-size:13.5px;line-height:1.45;padding:7px 0;border-bottom:1px dashed #EFE3CE}.ch-kv span:first-child{color:#76624C;flex:none}.ch-kv span:last-child{text-align:right;color:#4A3A2A;word-break:break-word}'+
    '.ch-memo{display:block;text-align:left;width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.55;color:#4A3A2A;background:#fff;border:1px solid #E6D8C2;border-radius:12px;padding:10px 12px;min-height:104px;resize:vertical;outline:none}'+
    '.ch-memo:focus{border-color:#C9B2E0;box-shadow:0 0 0 2px #EFE6F8}.ch-saved{font-size:12px;min-height:18px;margin-top:5px;color:#76624C}'+
    '.ch-btn2{display:block;width:100%;box-sizing:border-box;margin-top:16px;font:inherit;font-size:14.5px;font-weight:600;color:#6B4A33;background:#fff;border:1.5px solid #E2D4BE;border-radius:999px;min-height:46px;line-height:43px;text-align:center;text-decoration:none;cursor:pointer}.ch-btn2:active{opacity:.7}'+
    '.ch-x{flex:none;width:44px;height:44px;border:0;background:none;font-size:24px;line-height:1;color:#8C7963;border-radius:50%;cursor:pointer}'+
    '.ch-body{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch}'+
    '.ch-list{background:#fff;margin:12px;border:1px solid #EFE3CE;border-radius:14px;overflow:hidden}'+
    '.ch-row{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;font:inherit;text-align:left;background:none;border:0;border-bottom:1px solid #F1E7D6;padding:10px 12px;min-height:64px;cursor:pointer;color:inherit}'+
    '.ch-row:last-child{border-bottom:0}.ch-row:active{background:#FBF6EC}'+
    '.ch-av{flex:none;position:relative;width:44px;height:44px;border-radius:50%;background:conic-gradient(from 200deg,#F6C9B9,#F8DEAC,#CAE6C4,#BCE0E7,#D4CBED,#F6C9B9);display:flex;align-items:center;justify-content:center}'+
    '.ch-av span{position:relative;width:36px;height:36px;border-radius:50%;background:#FFFDF8;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:"Noto Serif TC",serif;font-weight:600;color:#6B4A33;font-size:15px}'+
    '.ch-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'+
    '.ch-m{flex:1;min-width:0}.ch-m b{display:flex;justify-content:space-between;gap:8px;font-size:15px;font-weight:600;color:#6B4A33}.ch-m b small{font-size:11.5px;font-weight:400;color:#8C7963;flex:none}'+
    '.ch-m span{display:block;font-size:13px;color:#76624C;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}'+
    '.ch-row.unread .ch-m span{color:#4A3A2A;font-weight:600}'+
    '.ch-m b .ch-nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;font-size:inherit;color:inherit;margin:0;font-weight:inherit}.ch-m b .ch-nm em{font-style:normal;font-size:11px;font-weight:600;color:#6E4F9E;background:#EFE6F8;border-radius:6px;padding:1px 6px;margin-left:6px;vertical-align:1px}'+
    '.ch-row.off{background:#FFFBF3}.ch-pin{padding:14px 24px 0;text-align:center;font-size:13px;line-height:1.8;color:#76624C}.ch-pin a{color:#6B4A33;font-weight:600}'+
    '.ch-n{flex:none;min-width:20px;height:20px;border-radius:999px;background:#D4694E;color:#fff;font-size:11.5px;line-height:20px;text-align:center;padding:0 6px;box-sizing:border-box}'+
    '.ch-empty{padding:40px 24px;text-align:center;font-size:14px;line-height:1.8;color:#76624C}.ch-empty a{color:#6B4A33;font-weight:600}'+
    '.ch-msgs{padding:12px 12px 6px;display:flex;flex-direction:column;gap:4px}'+
    '.ch-day{align-self:center;font-size:11.5px;color:#8C7963;background:#F1E9DC;border-radius:999px;padding:2px 10px;margin:8px 0 4px}'+
    '.ch-b{max-width:78%;padding:8px 12px;border-radius:16px;font-size:14.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word}'+
    '.ch-b.me{align-self:flex-end;background:#6B4A33;color:#FFFDF8;border-bottom-right-radius:5px}'+
    '.ch-b.them{align-self:flex-start;background:#fff;border:1px solid #EFE3CE;border-bottom-left-radius:5px}'+
    '.ch-tm{font-size:10.5px;color:#8C7963;margin:0 4px 4px}.ch-tm.me{align-self:flex-end}.ch-tm.them{align-self:flex-start}'+
    '.ch-in{flex:none;display:flex;align-items:flex-end;gap:8px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#FFFDF8;border-top:1px solid #EFE3CE}'+
    '.ch-in textarea{flex:1;min-width:0;font:inherit;font-size:16px;line-height:1.45;color:#4A3A2A;background:#F1E9DC;border:0;border-radius:18px;padding:9px 14px;resize:none;max-height:120px;outline:none;box-sizing:border-box}'+
    '.ch-in textarea:focus{box-shadow:0 0 0 2px #E2CFEE}'+
    '.ch-send{flex:none;font:inherit;font-size:15px;font-weight:600;color:#FFFDF8;background:#6B4A33;border:0;border-radius:999px;min-height:42px;padding:0 18px;cursor:pointer}.ch-send:disabled{opacity:.45;cursor:default}'+
    '.ch-err{font-size:12.5px;color:#B4566E;padding:0 14px 6px;background:#FFFDF8}.ch-err:empty{display:none}'+
    '.ch-note{font-size:11.5px;color:#8C7963;text-align:center;padding:6px 16px 0}'+
    '.ch-back:active,.ch-x:active,.ch-send:active{opacity:.7}'+
    /* 切換身分：會員｜引路人 */
    '.ch-sw{flex:none;display:flex;gap:4px;margin:10px 12px 0;padding:4px;background:#F1E9DC;border-radius:999px}'+
    '.ch-sw button{flex:1;font:inherit;font-size:14.5px;font-weight:600;color:#8C7963;background:none;border:0;border-radius:999px;min-height:40px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;-webkit-tap-highlight-color:transparent}'+
    '.ch-sw button.on{background:#fff;color:#6B4A33;box-shadow:0 1px 3px rgba(107,74,51,.16)}.ch-sw button:active{opacity:.7}'+
    '.ch-sw i{font-style:normal;min-width:18px;height:18px;border-radius:999px;background:#D4694E;color:#fff;font-size:11px;font-weight:600;line-height:18px;padding:0 5px;box-sizing:border-box}.ch-sw i:empty{display:none}';
  var mask=null, box=null, S={role:'member', view:'list', id:'', name:'', n:-1, timer:null, last:null, isG:null, un:{m:0,g:0,am:0,ag:0}};
  var OFF='official', OFFN='彩之語 官方', LINE='https://lin.ee/t0NBjud0';   // 會員 ↔ 官方 那一段對話的 id
  function isAdm(){ return S.role==='admin'||S.role==='admin_g'; }
  function peerG(){ return S.role==='member'||S.role==='admin_g'; }   // 對方是引路人（清單用 guide_id／guide_name）
  function meS(){ return S.role==='guide'?'guide':isAdm()?'admin':'member'; }   // 自己傳的訊息 sender 是什麼
  function isOff(){ return (S.role==='member'||S.role==='guide') && S.id===OFF; }
  function badges(){ if(window.rwChatBadge) window.rwChatBadge(); if(window.rwAdminChatBadge) window.rwAdminChatBadge(); }
  // 這個帳號是不是引路人（是的話私訊上面可以切換會員／引路人）；同一次瀏覽只問一次
  function guideCheck(){
    if(S.isG!==null) return Promise.resolve(S.isG);
    var k='rw_isg_'+(window.rwTokenSub?window.rwTokenSub(tok()||''):''), c=null; try{ c=sessionStorage.getItem(k); }catch(e){}
    if(c==='1'||c==='0'){ S.isG=c==='1'; return Promise.resolve(S.isG); }
    return rpc('my_guide').then(function(d){ return !!(d&&d.enabled); },function(){ return false; })
      .then(function(g){ S.isG=g; try{ sessionStorage.setItem(k,g?'1':'0'); }catch(e){} return g; });
  }
  // 兩邊各有幾則還沒看
  function unreads(){
    if(isAdm()) return rpc('admin_chat_unread').catch(function(){ return null; }).then(function(d){ d=d||{}; S.un.am=Number(d.m)||0; S.un.ag=Number(d.g)||0; drawSw(); return S.un; });
    return Promise.all([rpc('my_chat_unread').catch(function(){ return 0; }), S.isG?rpc('guide_chat_unread').catch(function(){ return 0; }):0])
      .then(function(r){ S.un.m=Number(r[0])||0; S.un.g=Number(r[1])||0; drawSw(); return S.un; });
  }
  // 上面的切換：引路人帳號＝會員｜引路人；後台＝會員｜引路人（跟誰聊）
  function tabs(){ return isAdm()?[['admin','會員','am'],['admin_g','引路人','ag']]:S.isG?[['member','會員','m'],['guide','引路人','g']]:null; }
  function swHtml(){ var T=tabs(); if(!T) return '';
    return '<div class="ch-sw" role="tablist" aria-label="'+(isAdm()?'切換對象':'切換身分')+'">'+T.map(function(r){ var on=S.role===r[0];
      return '<button type="button" role="tab" aria-selected="'+on+'"'+(on?' class="on"':'')+' data-ch-role="'+r[0]+'">'+r[1]+'<i data-ch-un="'+r[2]+'"></i></button>'; }).join('')+'</div>'; }
  function drawSw(){ if(!box) return; box.querySelectorAll('[data-ch-un]').forEach(function(i){ var n=S.un[i.getAttribute('data-ch-un')]||0; i.textContent=n?(n>99?'99+':n):''; }); }
  function css(){ if(document.getElementById('ch-css')) return; var s=document.createElement('style'); s.id='ch-css'; s.textContent=CSS; document.head.appendChild(s); }
  function api(){
    if(S.role==='admin') return {threads:'admin_official_threads', msgs:function(id){ return rpc('admin_official_messages',{p_member:id}); }, send:function(id,b){ return rpc('admin_send_official',{p_member:id,p_body:b}); }};
    if(S.role==='admin_g') return {threads:'admin_guide_threads', msgs:function(id){ return rpc('admin_guide_messages',{p_guide:id}); }, send:function(id,b){ return rpc('admin_send_guide',{p_guide:id,p_body:b}); }};
    if(S.role==='guide') return {threads:'guide_chat_threads', msgs:function(id){ return id===OFF?rpc('guide_official_messages'):rpc('guide_chat_messages',{p_member:id}); }, send:function(id,b){ return id===OFF?rpc('guide_send_official',{p_body:b}):rpc('guide_send_chat',{p_member:id,p_body:b}); }};
    return {threads:'my_chat_threads', msgs:function(id){ return id===OFF?rpc('my_official_messages'):rpc('my_chat_messages',{p_guide:id}); }, send:function(id,b){ return id===OFF?rpc('send_my_official',{p_body:b}):rpc('send_my_chat',{p_guide:id,p_body:b}); }}; }
  function stop(){ if(S.timer){ clearInterval(S.timer); S.timer=null; } }
  function onKey(e){ if(e.key==='Escape'){ if(closeSheet()) return; if(S.view==='thread' && !S.direct) list(); else close(); } }
  function close(){ stop(); if(mask) mask.hidden=true; document.body.style.overflow=''; document.removeEventListener('keydown',onKey);
    if(/^#g?chat/.test(location.hash) && history.replaceState) history.replaceState(null,'',location.pathname+location.search);
    badges(); }
  // info：名字可以點，跳出框（會員看引路人介紹、引路人看客戶資料＋備註），聊天室不關
  function head(title,sub,back,info){ var t=esc(title)+(sub?'<small>'+esc(sub)+'</small>':'');
    return '<div class="ch-h">'+(back?'<button type="button" class="ch-back" data-ch-back>‹ 返回</button>':'<span style="width:6px"></span>')+
      (info?'<button type="button" class="ch-t" data-ch-info>'+t+'</button>':'<div class="ch-t">'+t+'</div>')+
      '<button type="button" class="ch-x" data-ch-x aria-label="關閉">×</button></div>'; }
  function avatar(x){ var pg=peerG()&&!x.name, nm=x.official?'彩':pg?(x.guide_name||'引路人'):(x.name||'會員'), ini=Array.from(String(nm).trim()||'?')[0];
    var img=!pg||x.official||!window.SUPA?'':'<img alt="" loading="lazy" src="'+esc(window.SUPA.url+'/storage/v1/object/public/guide-photos/'+encodeURIComponent(x.guide_id)+'.jpg')+'" onerror="this.remove()">';
    return '<span class="ch-av"><span>'+esc(ini)+img+'</span></span>'; }
  // 對話清單
  // 清單裡的一列
  function row(x){ var pg=peerG(), id=x.official?OFF:pg?x.guide_id:x.member_uid, nm=x.official?OFFN:pg?(x.guide_name||'引路人'):(x.name||'會員'), un=Number(x.unread)||0, g=!pg;
    var pv=x.last_body?((x.last_sender===meS()?'你：':'')+x.last_body):(x.official?'有任何問題，都可以直接問我們':'還沒有訊息，點進去打個招呼');
    return '<button type="button" class="ch-row'+(un?' unread':'')+(x.official?' off':'')+'" data-ch-open="'+esc(id)+'" data-ch-name="'+esc(nm)+'"'+(g&&x.customer_id?' data-ch-cid="'+esc(x.customer_id)+'"':'')+'>'+avatar(x)+
      '<span class="ch-m"><b><span class="ch-nm">'+(x.official?'彩之語<em>官方</em>':esc(nm))+'</span><small>'+esc(when(x.last_at))+'</small></b><span>'+esc(pv)+'</span></span>'+(un?'<span class="ch-n">'+(un>99?'99+':un)+'</span>':'')+'</button>'; }
  // 對話清單
  function list(){
    stop(); S.view='list'; S.direct=false;
    box.innerHTML=head('私訊',S.role==='guide'?'官方客服・客人傳來的訊息':S.role==='admin'?'會員傳給官方的訊息':S.role==='admin_g'?'跟引路人的對話':'官方客服・你預約過的引路人',false)+swHtml()+'<div class="ch-body"><div class="ch-empty">載入中…</div></div>';
    drawSw();
    var load=function(){ if(tabs()) unreads();
      var P=rpc(api().threads);
      if(S.role==='guide') P=P.then(function(L){ return !Array.isArray(L)||!L.length?L:gcust().then(function(cs){   // 引路人：用自己取的稱呼
          L.forEach(function(x){ var c=findCust(cs,x.customer_id,x.name); if(c){ x.customer_id=c.id; x.name=custName(c); } }); return L; },function(){ return L; }); });
      if(S.role==='admin') P=P.then(aNames);   // 後台：用後台取的稱呼
      var O=S.role==='member'?rpc('my_official_chat').catch(function(){ return null; }):S.role==='guide'?rpc('guide_official_chat').catch(function(){ return null; }):null;
      Promise.all([P,O]).then(function(r){ if(S.view!=='list') return; var L=Array.isArray(r[0])?r[0]:[], b=box.querySelector('.ch-body');
        if(S.role==='member'||S.role==='guide'){ var o=r[1]||{};   // 官方固定在最上面
          L=[{official:true,last_body:o.last_body,last_sender:o.last_sender,last_at:o.last_at,unread:o.unread}].concat(L); }
        if(!L.length){ b.innerHTML='<div class="ch-empty">'+(S.role==='admin_g'?'還沒有引路人。':'會員傳訊息給官方以後，會出現在這裡。<br>也可以在「客戶管理」打開會員，按「💬 私訊」主動傳給他。')+'</div>'; return; }
        b.innerHTML='<div class="ch-list">'+L.map(row).join('')+'</div>'+(L.length===1&&S.role==='member'?'<div class="ch-pin">預約過引路人以後，也可以在這裡私訊他。<br><a href="booking.html#pick">去預約引路人 ›</a></div>':L.length===1&&S.role==='guide'?'<div class="ch-pin">客人預約你以後，也可以在這裡私訊你。</div>':'');
      }).catch(function(e){ var b=box.querySelector('.ch-body'); if(b && S.view==='list') b.innerHTML='<div class="ch-empty">'+esc(e.message)+'</div>'; }); };
    load(); S.timer=setInterval(load,15000);
  }
  function drawMsgs(L,keepPos){
    var w=box.querySelector('.ch-body'); if(!w) return;
    var nearBottom=w.scrollHeight-w.scrollTop-w.clientHeight<80, h='', day='', me=meS();
    if(!L.length) h='<div class="ch-empty">'+(S.role==='guide'&&!isOff()?'還沒有訊息，可以先跟客人打聲招呼。':S.role==='admin'?'還沒有訊息，可以先跟會員打聲招呼。':S.role==='admin_g'?'還沒有訊息，可以先跟引路人打聲招呼。':isOff()&&S.role==='guide'?'排班、方案、客人、帳務…<br>有任何問題都可以直接問，<br>我們看到會盡快回覆你。':isOff()?'預約、付款、改期、帳號…<br>有任何問題都可以直接問，<br>我們看到會盡快回覆你。':'有想問的都可以問，<br>引路人看到會回覆你。')+'</div>';
    L.forEach(function(m){ var d=dayLabel(m.created_at); if(d!==day){ day=d; h+='<div class="ch-day">'+esc(d)+'</div>'; }
      var c=m.sender===me?'me':'them'; h+='<div class="ch-b '+c+'">'+esc(m.body)+'</div><div class="ch-tm '+c+'">'+hm(m.created_at)+'</div>'; });
    w.innerHTML='<div class="ch-msgs">'+h+'</div>';
    if(!keepPos || nearBottom) w.scrollTop=w.scrollHeight;
  }
  // ===== 跳出來的框 =====
  function restGet(path){ return new Promise(function(res,rej){
    var go=function(){ fetch(window.SUPA.url+'/rest/v1/'+path,{headers:{apikey:window.SUPA.key,Authorization:'Bearer '+(tok()||window.SUPA.key)}})
      .then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(res).catch(function(){ rej(new Error('連線失敗，請稍後再試')); }); };
    if(window.SUPA) go(); else if(window.rwWithSupa) rwWithSupa(go); else rej(new Error('連線失敗')); }); }
  function sheet(title){ closeSheet();
    var m=document.createElement('div'); m.className='ch-sm'; m.setAttribute('data-ch-sm','');
    m.innerHTML='<div class="ch-sh" role="dialog" aria-label="'+esc(title)+'"><div class="ch-sh-h"><b>'+esc(title)+'</b><button type="button" class="ch-x" data-ch-shx aria-label="關閉">×</button></div><div data-ch-shb><div class="ch-empty">載入中…</div></div></div>';
    box.appendChild(m); return m.querySelector('[data-ch-shb]'); }
  function closeSheet(){ var m=box&&box.querySelector('[data-ch-sm]'); if(!m) return false; var n=m.querySelector('.ch-memo'); if(n) n.blur(); m.remove(); return true; }   // 關掉前先存備註
  function wallTxt(s){ var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(s||'')); if(!m) return ''; var d=new Date(+m[1],m[2]-1,+m[3]); return (+m[2])+'/'+(+m[3])+'（'+WD.charAt(d.getDay())+'）'+m[4]+':'+m[5]; }
  function money(n){ return '$'+(Number(n)||0).toLocaleString(); }
  // ===== 後台資料：在後台（admin.html）用頁面已經載好的；在網站其他頁（管理員帳號）直接讀資料庫 =====
  function enc(v){ return encodeURIComponent(v); }
  function restPatch(path,body){ return new Promise(function(res,rej){
    var go=function(){ fetch(window.SUPA.url+'/rest/v1/'+path,{method:'PATCH',headers:{apikey:window.SUPA.key,Authorization:'Bearer '+(tok()||window.SUPA.key),'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(body)})
      .then(function(r){ if(r.ok) return res(); return r.text().then(function(t){ rej(new Error(/admin_alias/.test(t)?'請先執行 SQL':'存檔失敗')); }); }).catch(function(){ rej(new Error('連線失敗，請稍後再試')); }); };
    if(window.SUPA) go(); else if(window.rwWithSupa) rwWithSupa(go); else rej(new Error('連線失敗')); }); }
  function txStats(T){ var spent=0, n=0, amt=0; (T||[]).forEach(function(t){ if(t.deleted||t.status==='已取消'||t.status==='已退費') return; var a=Number(t.amount)||0; spent+=a; if(!/^商品：/.test(String(t.service||''))){ n++; amt+=a; } }); return {spent:spent,n:n,amt:amt}; }
  function aCust(uid,cid){
    if(window.rwAdminCust) return Promise.resolve(window.rwAdminCust(uid,cid));
    return restGet(cid?'customers?id=eq.'+enc(cid)+'&select=*':'customers?member_uid=eq.'+enc(uid)+'&select=*&order=created_at.desc').then(function(L){
      var c=(L||[]).filter(function(x){ return !x.deleted; })[0]; if(!c) return null;
      return restGet('transactions?customer_id=eq.'+enc(c.id)+'&select=amount,status,service,deleted').catch(function(){ return []; })
        .then(function(T){ var st=txStats(T), o={}; for(var k in c) o[k]=c[k]; o.spent=st.spent; o.bookings=st.n; return o; }); }); }
  function aSaveCust(cid,patch){ return window.rwAdminSaveCust?window.rwAdminSaveCust(cid,patch):restPatch('customers?id=eq.'+enc(cid),patch); }
  function aGuide(id){
    if(window.rwAdminGuide) return Promise.resolve(window.rwAdminGuide(id));
    return restGet('guides?id=eq.'+enc(id)+'&select=*').then(function(L){ var g=(L||[])[0]; if(!g) return null;
      return restGet('transactions?guide_id=eq.'+enc(id)+'&select=amount,status,service,deleted').catch(function(){ return []; })
        .then(function(T){ var st=txStats(T); return {name:g.name,email:g.email,phone:g.phone,region:g.region,service_mode:g.service_mode,portal:!!g.portal_enabled,state:g.pending?'待申請':g.active?'上架中':'已停用',n:st.n,amt:st.amt}; }); }); }
  // 後台的會員清單：用後台取的稱呼
  function aNames(L){
    L=Array.isArray(L)?L:[];
    var put=function(x,c){ if(c){ x.customer_id=c.id; x.name=String(c.admin_alias||'').trim()||String(c.name||'').trim()||x.name; } if(!x.name) x.name=x.email||'會員'; };
    if(window.rwAdminCust){ L.forEach(function(x){ put(x,window.rwAdminCust(x.member_uid,x.customer_id)); }); return Promise.resolve(L); }
    var ids=L.map(function(x){ return x.customer_id; }).filter(Boolean);
    if(!ids.length){ L.forEach(function(x){ put(x,null); }); return Promise.resolve(L); }
    return restGet('customers?id=in.('+ids.map(enc).join(',')+')&select=id,name,admin_alias').then(function(cs){
      L.forEach(function(x){ put(x,(cs||[]).filter(function(c){ return c.id===x.customer_id; })[0]); }); return L; },function(){ L.forEach(function(x){ put(x,null); }); return L; }); }
  // 會員：引路人介紹（大頭照、地區、服務、自我介紹、方案）
  var GINFO={};
  function guideInfo(id,name){
    var b=sheet('引路人介紹');
    var p=GINFO[id]||(GINFO[id]=Promise.all([restGet('public_guides?id=eq.'+encodeURIComponent(id)+'&select=*'),restGet('public_plans?guide_id=eq.'+encodeURIComponent(id)+'&select=label,price,unit,guide_id&order=price').catch(function(){ return []; })])
      .then(function(r){ var g=(r[0]||[]).filter(function(x){ return x.id===id; })[0]; if(!g) throw new Error('找不到這位引路人的介紹'); return {g:g,plans:(r[1]||[]).filter(function(x){ return !x.guide_id||x.guide_id===id; })}; }));
    p.then(function(d){ if(!b.isConnected) return; var g=d.g, sv=Array.isArray(g.services)?g.services:String(g.services||'').split(/[、,，]/).filter(Boolean);
      var sub=[g.region,g.service_mode].filter(Boolean).map(esc).join('　·　');
      b.innerHTML='<div class="ch-pf">'+avatar({guide_id:id,guide_name:g.name||name})+'<div><div class="ch-pf-n">'+esc(g.name||name||'引路人')+'</div>'+(sub?'<div class="ch-pf-s">📍 '+sub+'</div>':'')+'</div></div>'+
        (sv.length?'<div class="ch-tags">'+sv.map(function(x){ return '<span>'+esc(x)+'</span>'; }).join('')+'</div>':'')+
        '<div class="ch-intro">'+(g.notes?esc(g.notes):'<span style="color:#8C7963">這位引路人還沒寫自我介紹。</span>')+'</div>'+
        (d.plans.length?'<div class="ch-lab">方案</div>'+d.plans.map(function(x){ return '<div class="ch-kv"><span>'+esc(x.label||'')+'</span><span>'+money(x.price)+'</span></div>'; }).join(''):'')+
        '<a class="ch-btn2" href="guide.html?id='+encodeURIComponent(id)+'" data-ch-prof>看可預約時間・預約 ›</a>';
    }).catch(function(e){ delete GINFO[id]; if(b.isConnected) b.innerHTML='<div class="ch-empty">'+esc(e.message)+'</div>'; });
  }
  // 引路人：客人資料（my_guide_customers；跟「客戶管理」同一份）。這次打開私訊只抓一次，改了稱呼／備註會更新
  function gcust(force){ if(force||!S.gc) S.gc=rpc('my_guide_customers').then(function(d){ return Array.isArray(d)?d:[]; }).catch(function(e){ S.gc=null; throw e; }); return S.gc; }
  function findCust(cs,cid,name){ var c=cid?cs.filter(function(x){ return x.id===cid; })[0]:null;
    if(!c){ var nm=String(name||'').trim(), hit=cs.filter(function(x){ return nm && (String(x.alias||'').trim()===nm || String(x.name||'').trim()===nm); }); if(hit.length===1) c=hit[0]; }   // 找不到編號時用名字對（同名只有一位才算）
    return c||null; }
  function custName(c){ return String(c.alias||'').trim()||String(c.name||'').trim()||'客戶'; }
  // 通知「客戶管理」（同一頁的引路人後台）同步更新
  function custSync(c,what){ try{ window.dispatchEvent(new CustomEvent('rw-cust-updated',{detail:{id:c.id,alias:what==='alias'?(c.alias||''):undefined,note:what==='note'?(c.note||''):undefined}})); }catch(e){} }
  // ✎ 改稱呼（框裡的名字旁邊）：Enter 或點別的地方就存、Esc 取消；空白或跟原本名字一樣＝用回原本的名字
  // o：{orig:原本名字, cur():現在的稱呼, html():名字那行, rest:平常顯示的小字, save(v):存（回 Promise）, after():存好以後}
  function nameEdit(b,o){
    var nmEl=b.querySelector('[data-ch-nm]'), ed=b.querySelector('[data-ch-ed]'), msg=b.querySelector('[data-ch-nmsg]');
    var back=function(){ msg.innerHTML=o.rest; msg.style.color=''; };
    ed.onclick=function(){
      if(b.querySelector('.ch-nmin')) return;
      var inp=document.createElement('input'); inp.className='ch-nmin'; inp.maxLength=30; inp.value=String(o.cur()||'').trim()||o.orig; inp.placeholder=o.orig; inp.setAttribute('aria-label','稱呼');
      nmEl.style.display='none'; ed.style.display='none'; nmEl.parentNode.insertBefore(inp,nmEl); inp.focus(); inp.select();
      msg.textContent='改成你習慣的稱呼，只有你看得到'; var done=false;
      var fin=function(){ inp.remove(); nmEl.style.display=''; ed.style.display=''; };
      var save=function(){ if(done) return; done=true; var v=inp.value.trim(); if(v===o.orig) v='';
        if(v===String(o.cur()||'').trim()){ fin(); back(); return; }
        fin(); msg.textContent='儲存中…'; msg.style.color='#76624C';
        Promise.resolve().then(function(){ return o.save(v); }).then(function(){
          nmEl.innerHTML=o.html(); var av=b.querySelector('[data-ch-av]'); if(av) av.innerHTML=avatar({name:v||o.orig});
          S.name=v||o.orig; var t=box.querySelector('.ch-h .ch-t'); if(t && t.firstChild) t.firstChild.nodeValue=S.name;   // 對話上面的名字也換
          if(o.after) o.after(); msg.textContent='✓ 稱呼已儲存（客戶管理也會一起改）'; msg.style.color='#4F8E6E';
          setTimeout(function(){ if(/稱呼已儲存/.test(msg.textContent)) back(); },2500);
        }).catch(function(e){ msg.textContent='儲存失敗：'+e.message; msg.style.color='#B4566E'; }); };
      inp.addEventListener('keydown',function(e){ if(e.key==='Enter'&&!e.isComposing){ e.preventDefault(); inp.blur(); } else if(e.key==='Escape'){ e.stopPropagation(); done=true; fin(); back(); } });
      inp.addEventListener('blur',save);
    };
  }
  // 備註（框裡的 textarea）：打完（離開）就存
  function memoBind(b,save){
    var ta=b.querySelector('.ch-memo'), svd=b.querySelector('.ch-saved'), last=ta.value;
    ta.addEventListener('blur',function(){ if(ta.value===last) return; var v=ta.value; svd.textContent='儲存中…'; svd.style.color='#76624C';
      Promise.resolve().then(function(){ return save(v); }).then(function(){ last=v; svd.textContent='✓ 已儲存（客戶管理也會一起改）'; svd.style.color='#4F8E6E'; })
        .catch(function(e){ svd.textContent='儲存失敗：'+e.message; svd.style.color='#B4566E'; }); });
  }
  // 引路人：客戶資料＋稱呼（✎）＋我的備註（只有引路人看得到）
  function custInfo(){
    var b=sheet('客戶資料'), name=S.name;
    var cidP=S.cid?Promise.resolve(S.cid):rpc('guide_chat_threads').then(function(L){ var x=(L||[]).filter(function(t){ return t.member_uid===S.id; })[0]; return (x&&x.customer_id)||''; },function(){ return ''; });
    Promise.all([cidP,gcust(true)]).then(function(r){ if(!b.isConnected) return;
      var c=findCust(r[1],r[0],name);
      if(!c){ b.innerHTML='<div class="ch-empty">這位客人還沒有預約紀錄。<br>預約過以後，這裡會顯示他的資料，也可以寫備註。</div>'; return; }
      var nm2=String(c.name||'').trim()||'客戶';
      var now=new Date(), nw=now.getFullYear()+'-'+p2(now.getMonth()+1)+'-'+p2(now.getDate())+'T'+p2(now.getHours())+':'+p2(now.getMinutes());
      var os=(c.orders||[]).filter(function(o){ return o.appointment_at && o.status!=='已取消' && o.status!=='已退費'; });
      var nx=os.filter(function(o){ return o.status==='已預約' && String(o.appointment_at).slice(0,16)>nw; }).sort(function(a,b2){ return String(a.appointment_at).localeCompare(String(b2.appointment_at)); })[0];
      var ls=os.filter(function(o){ return String(o.appointment_at).slice(0,16)<=nw; }).sort(function(a,b2){ return String(b2.appointment_at).localeCompare(String(a.appointment_at)); })[0];
      var od=function(o){ return wallTxt(o.appointment_at)+'　'+esc(String(o.service||'').split('｜')[0].replace(/（[^）]*）$/,''))+(o.status&&o.status!=='已預約'?'（'+esc(o.status)+'）':''); };
      var kv=function(k,v){ return v?'<div class="ch-kv"><span>'+k+'</span><span>'+v+'</span></div>':''; };
      var nameHtml=function(){ var al=String(c.alias||'').trim(); return esc(al||nm2)+(al&&al!==nm2?'<span class="o">（'+esc(nm2)+'）</span>':''); };
      b.innerHTML='<div class="ch-pf"><span data-ch-av>'+avatar({name:custName(c)})+'</span><div style="flex:1;min-width:0">'+
          '<div class="ch-pf-nr"><div class="ch-pf-n" data-ch-nm>'+nameHtml()+'</div><button type="button" class="ch-ed" data-ch-ed title="修改稱呼（只有你看得到）" aria-label="修改稱呼">✎</button></div>'+
          '<div class="ch-pf-s" data-ch-nmsg>客人</div></div></div>'+
        kv(/@/.test(c.contact||'')?'信箱':'聯絡',esc(c.contact||''))+kv('電話',esc(c.phone||''))+kv('地區',esc(c.area||''))+
        kv('消費',(c.bookings||0)+' 次・'+money(c.spend))+(nx?kv('下次預約',od(nx)):'')+(ls?kv('上次',od(ls)):'')+
        '<div class="ch-lab">我的備註（只有你看得到）</div><textarea class="ch-memo" maxlength="1000" placeholder="例：喜歡溫和陪伴，下次想聊感情…">'+esc(c.note||'')+'</textarea>'+
        '<div class="ch-saved" aria-live="polite">打完會自動儲存，跟「客戶管理」的備註是同一份</div>';
      nameEdit(b,{orig:nm2, cur:function(){ return c.alias; }, html:nameHtml, rest:'客人',
        save:function(v){ return rpc('set_my_customer_alias',{p_customer_id:c.id,p_alias:v}).then(function(){ c.alias=v; }); }, after:function(){ custSync(c,'alias'); }});
      memoBind(b,function(v){ return rpc('set_my_customer_note',{p_customer_id:c.id,p_note:v}).then(function(){ c.note=v; custSync(c,'note'); }); });
    }).catch(function(e){ if(b.isConnected) b.innerHTML='<div class="ch-empty">'+esc(e.message)+'</div>'; });
  }
  // 會員：官方的說明（也可以加官方 LINE）
  function offInfo(){
    var b=sheet(OFFN);
    b.innerHTML='<div class="ch-pf">'+avatar({official:true})+'<div><div class="ch-pf-n">彩之語 Rainbow Whisper</div><div class="ch-pf-s">官方客服</div></div></div>'+
      '<div class="ch-intro">'+(S.role==='guide'?'排班、方案、客人、帳務、後台操作…有任何問題，都可以直接在這裡問我們，看到會盡快回覆你。':'預約、付款、改期、帳號、想找適合的引路人…有任何問題，都可以直接在這裡問我們，看到會盡快回覆你。')+'</div>'+
      '<a class="ch-btn2" href="'+LINE+'" target="_blank" rel="noopener">也可以加官方 LINE ›</a>';
  }
  // 後台：會員資料（admin.html 給的 rwAdminCust）＋稱呼（✎）＋後台備註，跟「客戶管理」同一份；可以直接打開客戶管理那一位
  function adminInfo(){
    var b=sheet('會員資料');
    aCust(S.id,S.cid).then(function(c){ if(b.isConnected) adminInfoDraw(b,c); },function(e){ if(b.isConnected) b.innerHTML='<div class="ch-empty">'+esc(e.message)+'</div>'; });
  }
  function adminInfoDraw(b,c){
    if(!c){ b.innerHTML='<div class="ch-empty">這位會員還沒有客戶資料<br>（還沒做過測驗或預約）。</div>'; return; }
    var nm2=String(c.name||'').trim()||String(c.contact||'').trim()||'會員';
    var nameHtml=function(){ var al=String(c.admin_alias||'').trim(); return esc(al||nm2)+(al&&al!==nm2?'<span class="o">（'+esc(nm2)+'）</span>':''); };
    var kv=function(k,v){ return v?'<div class="ch-kv"><span>'+k+'</span><span>'+v+'</span></div>':''; };
    var jd=c.created_at?new Date(c.created_at):null, rest=esc(c.source||'會員')+(jd&&!isNaN(jd)?'・'+(jd.getMonth()+1)+'/'+jd.getDate()+' 加入':'');
    b.innerHTML='<div class="ch-pf"><span data-ch-av>'+avatar({name:String(c.admin_alias||'').trim()||nm2})+'</span><div style="flex:1;min-width:0">'+
        '<div class="ch-pf-nr"><div class="ch-pf-n" data-ch-nm>'+nameHtml()+'</div><button type="button" class="ch-ed" data-ch-ed title="修改稱呼（只有後台看得到）" aria-label="修改稱呼">✎</button></div>'+
        '<div class="ch-pf-s" data-ch-nmsg>'+rest+'</div></div></div>'+
      kv(/@/.test(c.contact||'')?'信箱':'聯絡',esc(c.contact||''))+kv('手機',esc(c.phone||''))+kv('地區',esc(c.area||''))+kv('消費',(c.bookings||0)+' 筆預約・'+money(c.spent))+
      '<div class="ch-lab">後台備註（只有後台看得到）</div><textarea class="ch-memo" maxlength="2000" placeholder="例：想找聊感情的引路人，喜歡溫和一點的…">'+esc(c.notes||'')+'</textarea>'+
      '<div class="ch-saved" aria-live="polite">打完會自動儲存，跟「客戶管理」的備註是同一份</div>'+
      '<button type="button" class="ch-btn2" data-ch-cust="'+esc(c.id)+'">打開客戶資料 ›</button>';
    var save=function(patch){ return aSaveCust(c.id,patch); };
    nameEdit(b,{orig:nm2, cur:function(){ return c.admin_alias; }, html:nameHtml, rest:rest,
      save:function(v){ return save({admin_alias:v||null}).then(function(){ c.admin_alias=v||null; }); }});
    memoBind(b,function(v){ return save({notes:v}).then(function(){ c.notes=v; }); });
  }
  // 後台：引路人資料（admin.html 給的 rwAdminGuide），可以直接打開引路人管理那一位
  function adminGuideInfo(){
    var b=sheet('引路人資料');
    aGuide(S.id).then(function(g){ if(b.isConnected) adminGuideDraw(b,g); },function(e){ if(b.isConnected) b.innerHTML='<div class="ch-empty">'+esc(e.message)+'</div>'; });
  }
  function adminGuideDraw(b,g){
    if(!g){ b.innerHTML='<div class="ch-empty">找不到這位引路人的資料。</div>'; return; }
    var kv=function(k,v){ return v?'<div class="ch-kv"><span>'+k+'</span><span>'+v+'</span></div>':''; };
    b.innerHTML='<div class="ch-pf">'+avatar({guide_id:S.id,guide_name:g.name})+'<div style="min-width:0"><div class="ch-pf-n">'+esc(g.name||'引路人')+'</div><div class="ch-pf-s">'+esc(g.state||'')+'</div></div></div>'+
      kv('信箱',esc(g.email||''))+kv('電話',esc(g.phone||''))+kv('地區',esc([g.region,g.service_mode].filter(Boolean).join('・')))+kv('預約',(g.n||0)+' 筆・'+money(g.amt))+
      (g.portal?'':'<div class="ch-saved" style="color:#B5713F;margin-top:10px">還沒開通引路人後台：要開通後，他登入才看得到你的訊息。</div>')+
      '<button type="button" class="ch-btn2" data-ch-guide="'+esc(S.id)+'">打開引路人資料 ›</button>';
  }
  // 跟一個人的對話
  function thread(id,name,direct,cid){
    stop(); S.view='thread'; S.id=id; S.name=name||''; S.n=-1; S.direct=!!direct; S.cid=cid||'';
    if(isOff()) S.name=OFFN;
    box.innerHTML=head(S.name||(peerG()?'引路人':'會員'),isOff()?'官方客服・看說明 ›':S.role==='guide'?'客人・看資料 ›':S.role==='admin'?'會員・看資料 ›':S.role==='admin_g'?'引路人・看資料 ›':'引路人・看介紹 ›',!direct,true)+
      '<div class="ch-body"><div class="ch-empty">載入中…</div></div><div class="ch-err" data-ch-err></div>'+
      '<form class="ch-in" data-ch-form><textarea rows="1" maxlength="1000" placeholder="輸入訊息…" aria-label="輸入訊息" data-ch-text></textarea><button type="submit" class="ch-send" data-ch-send disabled>傳送</button></form>';
    var ta=box.querySelector('[data-ch-text]'), sb=box.querySelector('[data-ch-send]'), er=box.querySelector('[data-ch-err]');
    function fit(){ ta.style.height='auto'; ta.style.height=Math.min(120,ta.scrollHeight)+'px'; sb.disabled=!ta.value.trim(); }
    ta.addEventListener('input',fit);
    ta.addEventListener('keydown',function(e){ if(e.key==='Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(min-width:700px)').matches){ e.preventDefault(); box.querySelector('[data-ch-form]').requestSubmit?box.querySelector('[data-ch-form]').requestSubmit():send(); } });   // 電腦：Enter 送出、Shift+Enter 換行
    box.querySelector('[data-ch-form]').onsubmit=function(e){ e.preventDefault(); send(); };
    var L=[];
    function load(first){ api().msgs(S.id).then(function(d){ if(S.view!=='thread') return; d=Array.isArray(d)?d:[]; if(d.length!==S.n || first){ S.n=d.length; L=d; drawMsgs(L,!first); badges(); } }).catch(function(e){ er.textContent=e.message; }); }
    function send(){ var b=ta.value.trim(); if(!b) return; sb.disabled=true; er.textContent='';
      api().send(S.id,b).then(function(m){ ta.value=''; fit(); if(m){ L=L.concat([m]); S.n=L.length; drawMsgs(L,false); } ta.focus(); })
        .catch(function(e){ er.textContent=e.message; sb.disabled=false; }); }
    load(true); S.timer=setInterval(function(){ load(false); },6000);
    setTimeout(function(){ if(window.matchMedia('(min-width:700px)').matches) ta.focus(); },60);
  }
  // opt：{role:'member'|'guide'|'admin'|'admin_g', id:'對方 id'（跟官方聊＝'official'）, name:'對方名字', cid:'客戶 id', auto:後台自動選分頁}
  function open(opt){
    opt=opt||{}; css(); S.gc=null; S.role=['guide','admin','admin_g'].indexOf(opt.role)>=0?opt.role:'member';
    if(!tok()){ location.href='account.html?next='+encodeURIComponent(location.pathname.split('/').pop()+location.search+'#chat'); return; }
    if(!mask){ mask=document.createElement('div'); mask.className='ch-mask'; mask.hidden=true; mask.setAttribute('role','dialog'); mask.setAttribute('aria-modal','true'); mask.setAttribute('aria-label','私訊');
      box=document.createElement('div'); box.className='ch-box'; mask.appendChild(box); document.body.appendChild(mask);
      mask.addEventListener('click',function(e){ if(e.target===mask || e.target.closest('[data-ch-x]')){ close(); return; }
        if(e.target.closest('[data-ch-back]')){ list(); return; }
        var rb=e.target.closest('[data-ch-role]'); if(rb){ var ro=rb.getAttribute('data-ch-role'); if(ro!==S.role){ S.role=ro; try{ sessionStorage.setItem(isAdm()?'rw_achat_role':'rw_chat_role',ro); }catch(_){} list(); } return; }   // 切換會員／引路人
        if(e.target.closest('[data-ch-shx]') || (e.target.classList && e.target.classList.contains('ch-sm'))){ closeSheet(); return; }
        if(e.target.closest('[data-ch-info]')){ if(isOff()) offInfo(); else if(S.role==='guide') custInfo(); else if(S.role==='admin') adminInfo(); else if(S.role==='admin_g') adminGuideInfo(); else guideInfo(S.id,S.name); return; }
        var gu=e.target.closest('[data-ch-guide]'); if(gu){ close(); if(window.rwAdminOpenGuide) window.rwAdminOpenGuide(gu.getAttribute('data-ch-guide')); else location.href='admin.html#guide='+enc(gu.getAttribute('data-ch-guide')); return; }   // 後台：打開引路人管理那一位（網站其他頁：到後台）
        var cu=e.target.closest('[data-ch-cust]'); if(cu){ close(); if(window.rwAdminOpenCust) window.rwAdminOpenCust(cu.getAttribute('data-ch-cust')); else location.href='admin.html#cust='+enc(cu.getAttribute('data-ch-cust')); return; }   // 後台：打開客戶管理那一位（網站其他頁：到後台）
        var pf=e.target.closest('[data-ch-prof]'); if(pf){ close(); var u=new URL(pf.href,location.href); if(u.pathname===location.pathname && u.search===location.search){ e.preventDefault(); window.scrollTo(0,0); } return; }   // 已經在這位的介紹頁：關掉私訊就好
        var r=e.target.closest('[data-ch-open]'); if(r) thread(r.getAttribute('data-ch-open'),r.getAttribute('data-ch-name'),false,r.getAttribute('data-ch-cid')||''); }); }
    mask.hidden=false; document.body.style.overflow='hidden'; document.addEventListener('keydown',onKey);
    var auto=!opt.role;   // 從右上角 💬 打開：引路人帳號自動選有新訊息的那邊
    if(!opt.id && isAdm()){   // 後台：從右上角 💬 打開（auto）就選有新訊息的那邊
      if(!opt.auto) return list();
      stop(); S.view='list'; box.innerHTML=head('私訊','',false)+'<div class="ch-body"><div class="ch-empty">載入中…</div></div>';
      unreads().then(function(u){ if(mask.hidden) return; var last=''; try{ last=sessionStorage.getItem('rw_achat_role')||''; }catch(e){}
        S.role=(u.ag>0&&!u.am)?'admin_g':(u.am>0&&!u.ag)?'admin':(last==='admin'||last==='admin_g')?last:'admin'; list(); });
      return; }
    if(!opt.id){ stop(); S.view='list'; box.innerHTML=head('私訊','',false)+'<div class="ch-body"><div class="ch-empty">載入中…</div></div>';
      guideCheck().then(function(g){ if(mask.hidden) return;
        if(!g){ S.role='member'; return list(); }
        return unreads().then(function(u){ if(mask.hidden) return;
          if(auto){ var last=''; try{ last=sessionStorage.getItem('rw_chat_role')||''; }catch(e){}
            S.role=(u.g>0&&!u.m)?'guide':(u.m>0&&!u.g)?'member':(last==='member'||last==='guide')?last:'guide'; }
          list(); }); }).catch(function(){ if(!mask.hidden) list(); });
      return; }
    if(!isAdm()) guideCheck();
    if(opt.id){ thread(opt.id,opt.name||'',false,opt.cid||''); if(!opt.name && !isOff()){ rpc(api().threads).then(function(L){ (L||[]).forEach(function(x){ var id=peerG()?x.guide_id:x.member_uid; if(id===S.id && S.view==='thread'){ S.name=peerG()?x.guide_name:x.name; var t=box.querySelector('.ch-t'); if(t && S.name) t.firstChild.nodeValue=S.name; } }); }).catch(function(){}); } }
  }
  window.RWChat={open:open, close:close};
})();
