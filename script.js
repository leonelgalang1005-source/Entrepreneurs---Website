(function(){
'use strict';
/* ===== core.js ===== */
var $=function(s,r){return (r||document).querySelector(s)};
var h=function(t,a){
  var e=document.createElement(t);
  a=a||{};
  for(var k in a){var v=a[k];if(v==null||v===false)continue;
    if(k==='class')e.className=v;
    else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),v);
    else e.setAttribute(k,v===true?'':v);}
  var kids=Array.prototype.slice.call(arguments,2);
  kids.forEach(function(c){([].concat(c)).flat(2).forEach(function(x){if(x==null||x===false)return;e.append(x.nodeType?x:document.createTextNode(String(x)))})});
  return e;
};
var LS={
  get:function(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};
var MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var pad=function(n){return String(n).padStart(2,'0')};
var iso=function(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
var pdate=function(s){var p=String(s).split('-').map(Number);return new Date(p[0],p[1]-1,p[2])};
var today0=function(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
var daysTo=function(d){return Math.round((d-today0())/864e5)};
var addDays=function(n){var d=today0();d.setDate(d.getDate()+n);return d};
var shortDate=function(d){return d.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
var empty=function(t){return h('p',{class:'empty'},t)};
var bad=function(m){var e=new Error(m);e.userMsg=true;return e};
var hash=function(s){var a=7;for(var i=0;i<String(s).length;i++)a=(a*31+String(s).charCodeAt(i))|0;return Math.abs(a)};
var toastT=0;
function toast(m){var t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true},3800)}

/* ===== data.js ===== */
/* Class code for logging in. Change it, then share it with your classmates.
   Note: anyone who views this page's source can read it, so it keeps casual visitors out, not determined ones. */
var CLASS_CODE='XMAS11';
/* Optional officer code. Officers can post announcements, deadlines, calendar events and study links,
   and remove other people's posts. Same note applies: it is visible in this file. */
var OFFICER_CODE='OFFICER11';
/* Live sharing for everyone: paste your Firebase Realtime Database address between the quotes,
   for example 'https://my-class-default-rtdb.asia-southeast1.firebasedatabase.app'
   Leave it empty and the site only saves on each person's own device. */
var FIREBASE_URL='https://entrep---website-default-rtdb.asia-southeast1.firebasedatabase.app/';
var PARTY_START=new Date(2026,11,16,0,0,0);   // countdown target: start of Dec 16, 2026 (local time)
var PARTY_END=new Date(2026,11,17,0,0,0);
var SCHEDULE=[
  {s:'13:00',e:'13:30',t:'Doors open and snacks',n:'Settle in, find your seat, say hi.'},
  {s:'13:30',e:'14:00',t:'Welcome and opening',n:'A few words from the officers.'},
  {s:'14:00',e:'15:00',t:'Party games',n:'Team games and prizes.'},
  {s:'15:00',e:'15:45',t:'Food and potluck',n:'Eat together.'},
  {s:'15:45',e:'16:30',t:'Gift exchange',n:'Check the wishlist to see what people want.'},
  {s:'16:30',e:'16:45',t:'Class photo',n:'Everyone in the frame.'},
  {s:'16:45',e:'17:15',t:'Clean-up and goodbyes',n:'Many hands make light work.'}
];
var ALBUMS=['Class moments','Events','Christmas party','Behind the scenes'];
var EMOJI=['❤️','😂','🔥'];
var HOLIDAYS=[{m:11,d:25,t:'Christmas Day'},{m:11,d:31,t:"New Year's Eve"},{m:0,d:1,t:"New Year's Day"}];
var TT_DAYS=['Mon','Tue','Wed','Thu','Fri'];
var TT=[
  ['Math','English','Science','Math','Entrepreneurship'],
  ['English','Entrepreneurship','Math','English','Science'],
  ['Science','Math','English','Entrepreneurship','Math'],
  ['PE','Science','Homeroom','PE','English'],
  ['Entrepreneurship','Social Studies','Computer','Social Studies','Homeroom'],
  ['Social Studies','Computer','Entrepreneurship','Science','Computer']
];
var EX_ANN=[{title:'Welcome to the section site',body:'Class officers post announcements here, so check back before class.',ex:1}];
var EX_DEAD=function(){return [
  {title:'Example: project proposal',subject:'Entrepreneurship',kind:'Project',due:iso(addDays(5)),ex:1},
  {title:'Example: quarterly exam',subject:'Math',kind:'Exam',due:iso(addDays(14)),ex:1}]};
var EX_RES=[
  {title:'Khan Academy',url:'https://www.khanacademy.org',note:'Free lessons in math and science',ex:1},
  {title:'Desmos graphing calculator',url:'https://www.desmos.com/calculator',note:'Plot functions online',ex:1},
  {title:'Purdue OWL',url:'https://owl.purdue.edu',note:'Writing and citation guides',ex:1}];

/* ===== store.js ===== */
var db=null,assetsApi=null,userApi=null,canAdmin=false,readOnly=false,rt=false;
var me={id:null};
var FB={base:'',data:{},ev:null};
function deviceId(){var v=LS.get('ec:uid',null);if(!v){v='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);LS.set('ec:uid',v)}return v}
function setLive(on){var e=$('#live');if(!e)return;e.hidden=false;e.textContent=on?'Live':'Reconnecting...';e.className='pill '+(on?'ok':'warn')}
function rtReq(method,path,body){
  return fetch(FB.base+path+'.json',{method:method,body:body===undefined?undefined:JSON.stringify(body)}).then(function(r){
    if(!r.ok)throw new Error('http '+r.status);
    return r.json().catch(function(){return null});
  });
}
function mergeInto(t,d){for(var k in d){if(d[k]===null)delete t[k];else t[k]=d[k]}}
function rtApply(path,data,merge){
  var segs=path.split('/').filter(Boolean);
  if(!segs.length){
    if(merge&&data&&typeof data==='object')mergeInto(FB.data,data);else FB.data=(data&&typeof data==='object')?data:{};
    return Object.keys(stores);
  }
  var o=FB.data;
  for(var i=0;i<segs.length-1;i++){if(o[segs[i]]==null||typeof o[segs[i]]!=='object')o[segs[i]]={};o=o[segs[i]]}
  var k=segs[segs.length-1];
  if(merge&&data&&typeof data==='object'){if(o[k]==null||typeof o[k]!=='object')o[k]={};mergeInto(o[k],data)}
  else if(data===null)delete o[k];
  else o[k]=data;
  return [segs[0]];
}
function rtNotify(names){
  names.forEach(function(n){
    var s=stores[n];if(!s)return;
    var col=FB.data[n]||{};
    s.items=Object.keys(col).map(function(id){var r=col[id];return(r&&typeof r==='object')?Object.assign({},r,{id:id}):null}).filter(Boolean);
    s.loaded=true;s.fire();
  });
}
function rtStart(){
  if(FB.ev)return;
  var ev=new EventSource(FB.base+'/app.json');FB.ev=ev;
  var t=setTimeout(function(){Object.keys(stores).forEach(function(n){var s=stores[n];if(!s.loaded){s.loaded=true;s.fire()}})},10000);
  function handle(merge){return function(e){clearTimeout(t);try{var m=JSON.parse(e.data);rtNotify(rtApply(m.path,m.data,merge))}catch(x){}}}
  ev.addEventListener('put',handle(false));
  ev.addEventListener('patch',handle(true));
  ev.addEventListener('cancel',function(){toast('Live updates are blocked. Check the Firebase database rules.')});
  ev.onopen=function(){setLive(true)};
  ev.onerror=function(){setLive(false)};
}
function Store(name){
  var s={name:name,items:[],loaded:false,subs:[]};
  s.on=function(f){s.subs.push(f)};
  s.fire=function(){s.subs.forEach(function(f){f()})};
  s.connect=function(){
    if(rt){rtStart();return}
    if(!db){s.items=LS.get('ec:'+name,[]);s.loaded=true;s.fire();return}
    var t=setTimeout(function(){if(!s.loaded){s.loaded=true;s.fire()}},10000);
    db.collection(name).onSnapshot(function(snap){
      clearTimeout(t);
      s.items=snap.docs.map(function(d){var o=Object.assign({},d.data());o.id=d.id;return o});
      s.loaded=true;s.fire();
    },function(){clearTimeout(t);s.loaded=true;s.fire()});
  };
  s.add=function(data){
    var rec=Object.assign({},data,{at:Date.now(),uid:me.id});
    if(db)return db.collection(name).add(rec);
    if(rt)return rtReq('POST','/app/'+name,rec);
    rec.id='l'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    s.items=[rec].concat(s.items);LS.set('ec:'+name,s.items);s.fire();return Promise.resolve();
  };
  s.del=function(id){
    if(db)return db.collection(name).doc(id).delete();
    if(rt)return rtReq('DELETE','/app/'+name+'/'+id);
    s.items=s.items.filter(function(x){return x.id!==id});LS.set('ec:'+name,s.items);s.fire();return Promise.resolve();
  };
  return s;
}
var stores={};
['wishes','notes','birthdays','photos','reactions','announcements','deadlines','resources','events','chat'].forEach(function(n){stores[n]=Store(n)});
var canDel=function(it){
  if(db)return canAdmin||(me.id&&it.uid===me.id);
  return !!auth.officer||(!!auth.name&&!!me.id&&it.uid===me.id);
};
var isAdmin=function(){return db?canAdmin:!!auth.officer};
function delBtn(fn,label){
  return h('button',{class:'x',type:'button','aria-label':label,onclick:function(){Promise.resolve().then(fn).catch(function(){toast('Could not remove that.')})}},'✕');
}

/* ===== auth.js ===== */
var auth={name:'',officer:false};
(function(){var v=LS.get('ec:login',null);if(v&&typeof v.name==='string'){auth.name=v.name.slice(0,30);auth.officer=!!v.officer}})();
var loginReturn=null;
function openLogin(why){
  loginReturn=document.activeElement;
  $('#loginWhy').textContent=why||'';$('#loginErr').textContent='';
  $('#loginNick').value=LS.get('ec:name','')||'';
  $('#login').hidden=false;document.body.style.overflow='hidden';
  setTimeout(function(){$('#loginNick').focus()},0);
}
function closeLogin(){
  $('#login').hidden=true;document.body.style.overflow='';$('#loginCode').value='';$('#loginOfficer').value='';
  if(loginReturn&&loginReturn.focus)loginReturn.focus();
}
function doLogout(){auth.name='';auth.officer=false;LS.set('ec:login',null);toast('Logged out.');applyAuth()}
function wireAuth(){
  $('#loginBtn').addEventListener('click',function(){if(auth.name)doLogout();else openLogin()});
  $('#loginCancel').addEventListener('click',closeLogin);
  $('#login').addEventListener('click',function(e){if(e.target===$('#login'))closeLogin()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('#login').hidden)closeLogin()});
  $('#loginForm').addEventListener('submit',function(e){
    e.preventDefault();
    var nick=$('#loginNick').value.trim(),code=$('#loginCode').value.trim().toLowerCase(),err=$('#loginErr'),card=$('#loginForm');
    if(!nick){err.textContent='Enter a nickname.';return}
    if(code!==String(CLASS_CODE).trim().toLowerCase()){
      err.textContent='That class code does not match. Ask your class officers.';
      card.classList.remove('shake');void card.offsetWidth;card.classList.add('shake');$('#loginCode').select();return;
    }
    var oc=$('#loginOfficer').value.trim().toLowerCase(),officer=false;
    if(oc){
      if(oc!==String(OFFICER_CODE).trim().toLowerCase()){err.textContent='That officer code does not match. Leave it empty if you are not an officer.';card.classList.remove('shake');void card.offsetWidth;card.classList.add('shake');return}
      officer=true;
    }
    auth.name=nick;auth.officer=officer;LS.set('ec:login',{name:nick,officer:officer});LS.set('ec:name',nick);
    closeLogin();toast('Welcome, '+nick+'!');applyAuth();
    if(typeof confetti==='function')confetti();
  });
}

/* ===== forms.js ===== */
function form(box,fields,label,onSubmit,opts){
  opts=opts||{};
  if(opts.gate&&!auth.name){
    box.replaceChildren(h('div',{class:'lock'},h('p',{},opts.lock||'Log in to add something.'),h('button',{class:'btn primary',type:'button',onclick:function(){openLogin()}},'Log in')));
    return null;
  }
  var f=h('form',{class:'form',autocomplete:'off'});
  var base=box.id||'f';
  fields.forEach(function(fd){
    var id=base+'-'+fd.name,el;
    if(fd.type==='select')el=h('select',{id:id,name:fd.name,required:!!fd.required},fd.options.map(function(o){return h('option',{value:o[0]},o[1])}));
    else if(fd.type==='textarea')el=h('textarea',{id:id,name:fd.name,rows:3,maxlength:fd.len||240,required:!!fd.required,placeholder:fd.ph||null});
    else el=h('input',{id:id,name:fd.name,type:fd.type||'text',maxlength:(fd.type&&fd.type!=='text')?null:(fd.len||80),required:!!fd.required,placeholder:fd.ph||null,min:fd.min!=null?fd.min:null,max:fd.maxv!=null?fd.maxv:null});
    if(fd.remember)el.value=LS.get('ec:name','');
    if(fd.locked&&auth.name){el.value=auth.name;el.readOnly=true}
    f.append(h('div',{class:'field'+(fd.wide?' wide':'')},h('label',{'for':id},fd.label),el));
  });
  var btn=h('button',{class:'btn primary',type:'submit'},label);
  f.append(btn);
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var data={};new FormData(f).forEach(function(v,k){data[k]=String(v).trim()});
    btn.disabled=true;
    Promise.resolve().then(function(){return onSubmit(data)}).then(function(){
      fields.forEach(function(fd){if(fd.remember&&data[fd.name])LS.set('ec:name',data[fd.name])});
      f.reset();
      fields.forEach(function(fd){if(fd.remember)f.elements[fd.name].value=LS.get('ec:name','')});
      toast('Added.');if(typeof confetti==='function'){var rc=btn.getBoundingClientRect();confetti(rc.left+rc.width/2,rc.top)}
    }).catch(function(err){toast(err&&err.userMsg?err.message:'Could not save. You may need Contributor access.')}).then(function(){btn.disabled=false});
  });
  box.replaceChildren(f);
  return f;
}
function makeTabs(el,labels,sel,pick){
  function paint(){Array.prototype.forEach.call(el.children,function(b,i){b.setAttribute('aria-selected',String(i===sel))})}
  el.replaceChildren.apply(el,labels.map(function(l,i){return h('button',{class:'tab',type:'button',role:'tab',onclick:function(){sel=i;paint();pick(i)}},l)}));
  paint();
}

/* ===== countdown.js ===== */
function setU(id,v){var e=$(id);if(e.textContent!==v){e.textContent=v;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}}
function tick(){
  var now=Date.now(),t=$('#ticket'),msg=$('#cdMsg'),units=$('#units');
  if(now<PARTY_START.getTime()){
    var s=Math.floor((PARTY_START.getTime()-now)/1000);
    setU('#cd-d',pad(Math.floor(s/86400)));
    setU('#cd-h',pad(Math.floor(s%86400/3600)));
    setU('#cd-m',pad(Math.floor(s%3600/60)));
    setU('#cd-s',pad(s%60));
    t.dataset.state='before';units.hidden=false;msg.hidden=true;
  }else if(now<PARTY_END.getTime()){
    if(t.dataset.state!=='today'){t.dataset.state='today';units.hidden=true;msg.hidden=false;msg.replaceChildren('It is party day!',h('small',{},'Check the schedule below to see what is happening now.'));if(typeof confetti==='function')setTimeout(confetti,600)}
  }else if(t.dataset.state!=='after'){
    t.dataset.state='after';units.hidden=true;msg.hidden=false;
    msg.replaceChildren('The party is done.',h('small',{},'Add your photos to the gallery and leave a note on the wall.'));
  }
}
function fmtTime(hm){var p=hm.split(':').map(Number);return new Date(2000,0,1,p[0],p[1]).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}
function renderSchedule(){
  var n=new Date(),isDay=n.getTime()>=PARTY_START.getTime()&&n.getTime()<PARTY_END.getTime(),mins=n.getHours()*60+n.getMinutes();
  var toM=function(x){var p=x.split(':').map(Number);return p[0]*60+p[1]};
  $('#tl').replaceChildren.apply($('#tl'),SCHEDULE.map(function(it){
    var live=isDay&&mins>=toM(it.s)&&mins<toM(it.e);
    return h('li',{class:live?'now':null},h('div',{class:'t'},fmtTime(it.s)),h('div',{},h('h3',{},it.t,' ',live?h('span',{class:'pill crit'},'Happening now'):null),h('p',{},it.n)));
  }));
}

/* ===== wishlist.js ===== */
function renderWishes(){
  var box=$('#wishGrid'),s=stores.wishes;box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading wishes...'));return}
  if(!s.items.length){box.append(empty('No wishes yet. Add the first one above.'));return}
  var by=new Map();
  s.items.slice().sort(function(a,b){return a.at-b.at}).forEach(function(w){
    var k=String(w.name||'Someone').trim().toLowerCase();
    if(!by.has(k))by.set(k,{name:w.name||'Someone',list:[]});
    by.get(k).list.push(w);
  });
  Array.from(by.values()).sort(function(a,b){return a.name.localeCompare(b.name)}).forEach(function(g){
    box.append(h('article',{class:'wcard'},h('h3',{},g.name),h('ul',{},g.list.map(function(w){
      return h('li',{},h('span',{},w.wish),canDel(w)?delBtn(function(){return stores.wishes.del(w.id)},'Remove wish'):null);
    }))));
  });
}

/* ===== gallery.js ===== */
var album='All',lbList=[],lbI=0,lbTimer=0,lbPrevFocus=null,lbDelArm=0;
function reactionsFor(){
  var m=new Map();
  stores.reactions.items.forEach(function(r){
    var o=m.get(r.photo)||{total:0,by:{},mine:null};
    o.total++;o.by[r.emoji]=(o.by[r.emoji]||0)+1;
    if(me.id&&r.uid===me.id)o.mine=r.emoji;
    m.set(r.photo,o);
  });
  return m;
}
function photosShown(){return stores.photos.items.filter(function(p){return album==='All'||p.album===album}).sort(function(a,b){return b.at-a.at})}
function renderGallery(){
  var g=$('#gGrid'),s=stores.photos,rx=reactionsFor(),list=photosShown();
  g.replaceChildren();
  $('#playBtn').disabled=!list.length;
  if(!s.loaded){g.append(h('p',{class:'muted'},'Loading photos...'));return}
  if(!list.length){
    for(var i=0;i<6;i++)g.append(h('button',{class:'tile ph',type:'button',onclick:openUpload},i===0?'Add the first photo':'Photo goes here'));
    return;
  }
  var fav=null,best=0;
  s.items.forEach(function(p){var t=(rx.get(p.id)||{}).total||0;if(t>best){best=t;fav=p.id}});
  list.forEach(function(p,i){
    var r=rx.get(p.id)||{total:0};
    var img=h('img',{alt:p.caption||'Class photo',loading:'lazy'});
    var gone=function(){img.replaceWith(h('div',{class:'broken'},'Photo unavailable'))};
    img.addEventListener('error',gone);
    photoSrc(p).then(function(u){img.src=u},gone);
    g.append(h('button',{class:'tile',type:'button','aria-label':'Open photo'+(p.caption?': '+p.caption:''),onclick:function(){openLb(list,i,false)}},
      img,fav===p.id?h('span',{class:'pill ok fav'},'Class favorite'):null,
      h('span',{class:'cap'},h('span',{},p.caption||''),h('span',{},r.total?'♥ '+r.total:''))));
  });
}
function openUpload(){
  if(!auth.name){openLogin('Log in to add photos.');return}
  if(!assetsApi&&!rt){toast('Photo uploads are not available for your account yet.');return}
  $('#upForm').hidden=false;$('#upFiles').focus();
}
function shrink(file,max,q){
  max=max||1600;q=q||.85;
  return createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bmp){
    var k=Math.min(1,max/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
    c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    return new Promise(function(res,rej){c.toBlob(function(b){b?res(b):rej(new Error('encode'))},'image/jpeg',q)});
  });
}
function openLb(list,i,play){
  lbList=list;lbI=i;lbPrevFocus=document.activeElement;
  $('#lb').hidden=false;document.body.style.overflow='hidden';
  showLb();$('#lbClose').focus();
  if(play)startPlay();else stopPlay();
}
function closeLb(){stopPlay();$('#lb').hidden=true;document.body.style.overflow='';if(lbPrevFocus&&lbPrevFocus.focus)lbPrevFocus.focus()}
function showLb(){
  var p=lbList[lbI];if(!p){closeLb();return}
  var img=$('#lbImg');img.removeAttribute('src');img.alt=p.caption||'Class photo';photoSrc(p).then(function(u){if(lbList[lbI]===p)img.src=u},function(){});
  $('#lbCap').textContent=p.caption||'';
  $('#lbMeta').textContent=[p.album,p.name?'by '+p.name:'',shortDate(new Date(p.at))].filter(Boolean).join(' · ');
  $('#lbCount').textContent=(lbI+1)+' of '+lbList.length;
  var multi=lbList.length>1;$('#lbPrev').hidden=!multi;$('#lbNext').hidden=!multi;
  var d=$('#lbDel');d.hidden=!canDel(p);d.textContent='Remove photo';lbDelArm=0;
  renderRx();
}
function renderRx(){
  var p=lbList[lbI];if(!p)return;
  var r=reactionsFor().get(p.id)||{by:{},mine:null};
  $('#lbRx').replaceChildren.apply($('#lbRx'),EMOJI.map(function(e){
    return h('button',{class:'lbtn',type:'button','aria-pressed':String(r.mine===e),onclick:function(){react(p.id,e)}},e+' '+(r.by[e]||0));
  }));
}
function step(d){if(!lbList.length)return;lbI=(lbI+d+lbList.length)%lbList.length;showLb()}
function startPlay(){stopPlay();$('#lbPlay').textContent='Pause';lbTimer=setInterval(function(){step(1)},3500)}
function stopPlay(){clearInterval(lbTimer);lbTimer=0;$('#lbPlay').textContent='Play'}
function react(photo,emoji){
  if(!auth.name){openLogin('Log in to react to photos.');return}
  if(!me.id){toast('Sign in to react to photos.');return}
  var s=stores.reactions,mine=s.items.find(function(r){return r.photo===photo&&r.uid===me.id});
  var same=mine&&mine.emoji===emoji,job;
  if(db){
    var ref=db.collection('reactions').doc(photo+'__'+me.id);
    job=same?ref.delete():ref.set({photo:photo,emoji:emoji,uid:me.id,at:Date.now()});
  }else{
    s.items=s.items.filter(function(r){return !(r.photo===photo&&r.uid===me.id)});
    if(!same)s.items.push({id:'l'+Date.now(),photo:photo,emoji:emoji,uid:me.id});
    LS.set('ec:reactions',s.items);s.fire();job=Promise.resolve();
  }
  job.catch(function(){toast('Could not save your reaction.')});
}

var imgCache={};
function photoSrc(p){
  if(!rt)return Promise.resolve('/_blob/'+p.asset);
  if(!imgCache[p.asset])imgCache[p.asset]=rtReq('GET','/img/'+p.asset).then(function(v){if(typeof v!=='string')throw new Error('missing');return v}).catch(function(e){delete imgCache[p.asset];throw e});
  return imgCache[p.asset];
}
function toDataUrl(b){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result)};r.onerror=rej;r.readAsDataURL(b)})}
function uploadPhoto(file){
  if(rt){
    return shrink(file,900,.7).then(toDataUrl).then(function(u){
      var id='i'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      return rtReq('PUT','/img/'+id,u).then(function(){return id});
    });
  }
  return shrink(file).then(function(b){return assetsApi.upload(b,{type:'image/jpeg'})}).then(function(r){return r.id});
}

/* ===== birthdays.js ===== */
function nextBday(b){var t=today0(),d=new Date(t.getFullYear(),b.month-1,b.day);if(d<t)d=new Date(t.getFullYear()+1,b.month-1,b.day);return d}
function untilText(n){return n===0?'Today':n===1?'Tomorrow':'in '+n+' days'}
function renderBdays(){
  var s=stores.birthdays,nx=$('#bdayNext'),ul=$('#bdayList');nx.replaceChildren();ul.replaceChildren();
  if(!s.loaded){ul.append(h('li',{},h('span',{class:'muted'},'Loading birthdays...')));return}
  if(!s.items.length){nx.append(empty('No birthdays yet. Add yours above.'));return}
  var thisM=new Date().getMonth()+1;
  var list=s.items.map(function(b){var d=nextBday(b);return Object.assign({},b,{d:d,n:daysTo(d)})}).sort(function(a,b){return a.n-b.n});
  var f=list[0];
  nx.append(h('div',{class:'next'},h('span',{class:'muted'},'Next birthday'),h('b',{},f.name),h('span',{class:'pill '+(f.n===0?'crit':'ok')},untilText(f.n)),h('span',{class:'muted'},MONTHS[f.month-1]+' '+f.day)));
  list.forEach(function(b){
    ul.append(h('li',{},h('div',{class:'l'},h('strong',{},b.name),' ',h('small',{},MONTHS[b.month-1]+' '+b.day)),
      h('div',{class:'r'},b.month===thisM?h('span',{class:'pill warn'},'This month'):null,h('span',{class:'muted'},untilText(b.n)),canDel(b)?delBtn(function(){return stores.birthdays.del(b.id)},'Remove birthday'):null)));
  });
}

/* ===== messages.js ===== */
function renderNotes(){
  var box=$('#wall'),s=stores.notes;box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading messages...'));return}
  if(!s.items.length){box.append(empty('The wall is empty. Write the first note above.'));return}
  s.items.slice().sort(function(a,b){return b.at-a.at}).forEach(function(n){
    var hs=hash(n.id||n.at);
    box.append(h('article',{class:'note n'+(1+hs%4),style:'--rot:'+(((hs>>3)%7)-3)*0.6+'deg'},
      n.to?h('p',{class:'to'},'To '+n.to):null,h('p',{},n.text),
      h('footer',{},h('span',{},(n.name||'A classmate')+' · '+shortDate(new Date(n.at))),canDel(n)?delBtn(function(){return stores.notes.del(n.id)},'Remove message'):null)));
  });
}

/* ===== chat.js ===== */
var chatSeen=LS.get('ec:chatSeen',null);
if(chatSeen==null){chatSeen=Date.now();LS.set('ec:chatSeen',chatSeen)}
var chatVisible=false,chatFirst=true,chatStick=false;
function chatList(){return stores.chat.items.slice().sort(function(a,b){return a.at-b.at})}
function markSeen(){
  var l=chatList(),last=l.length?l[l.length-1].at:Date.now();
  if(last>chatSeen){chatSeen=last;LS.set('ec:chatSeen',chatSeen)}
  var b=$('#chatBadge');if(b)b.hidden=true;
}
function updateBadge(){
  var b=$('#chatBadge');if(!b)return;
  if(chatVisible){markSeen();return}
  var n=chatList().filter(function(m){return m.at>chatSeen&&m.uid!==me.id}).length;
  b.hidden=!n;b.textContent=n>9?'9+':String(n);
}
function renderChat(){
  var box=$('#chatLog'),s=stores.chat;if(!box)return;
  var near=box.scrollHeight-box.scrollTop-box.clientHeight<90;
  box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading chat...'));return}
  var list=chatList().slice(-100);
  if(!list.length)box.append(h('p',{class:'muted',style:'margin:auto;text-align:center'},'No messages yet. Say hi!'));
  list.forEach(function(m){
    var mine=!!me.id&&m.uid===me.id;
    box.append(h('div',{class:'bub'+(mine?' me':'')},
      mine?null:h('span',{class:'who'},m.name||'Someone'),
      h('p',{},m.text),
      h('span',{class:'tm'},new Date(m.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),' ',canDel(m)?delBtn(function(){return stores.chat.del(m.id)},'Remove message'):null)));
  });
  if(chatFirst||near||chatStick){box.scrollTop=box.scrollHeight;chatFirst=false;chatStick=false}
  updateBadge();
}
function pruneChat(){
  var all=chatList();
  if(all.length>250)all.slice(0,all.length-200).forEach(function(m){stores.chat.del(m.id).catch(function(){})});
}
function buildChat(){
  var box=$('#chatForm');if(!box)return;
  if(!auth.name){
    box.replaceChildren(h('div',{class:'lock',style:'margin:0;border:0;border-radius:0'},h('p',{},'Log in to join the chat.'),h('button',{class:'btn primary',type:'button',onclick:function(){openLogin()}},'Log in')));
    return;
  }
  var input=h('input',{id:'chatIn',maxlength:'300',autocomplete:'off',placeholder:'Type a message',required:true});
  var send=h('button',{class:'btn primary',type:'submit'},'Send');
  var f=h('form',{class:'chatbar'},h('label',{class:'sr','for':'chatIn'},'Message'),input,send);
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var t=input.value.trim();if(!t)return;
    input.value='';chatStick=true;send.disabled=true;
    stores.chat.add({name:auth.name,text:t}).then(pruneChat).catch(function(){toast('Could not send. Check your connection.');input.value=t}).then(function(){send.disabled=false;input.focus()});
  });
  box.replaceChildren(f);
}
function chatWatch(){
  var sec=$('#chat');
  if(!sec||!window.IntersectionObserver)return;
  new IntersectionObserver(function(es){es.forEach(function(e){chatVisible=e.isIntersecting&&e.intersectionRatio>0.25;if(chatVisible)markSeen()})},{threshold:[0,.25,.5]}).observe(sec);
}

/* ===== school.js ===== */
function renderAnn(){
  var box=$('#annList'),s=stores.announcements;box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading...'));return}
  var ex=!s.items.length,items=ex?EX_ANN:s.items.slice().sort(function(a,b){return b.at-a.at});
  items.forEach(function(a){
    box.append(h('article',{class:'ann'},h('h3',{},a.title),
      h('div',{class:'m'},a.ex?h('span',{class:'pill'},'Example'):shortDate(new Date(a.at)),(!a.ex&&isAdmin())?delBtn(function(){return stores.announcements.del(a.id)},'Remove announcement'):null),
      h('p',{},a.body)));
  });
}
function dlRow(x){
  var n=x.n,tone=n<=1?'crit':n<=7?'warn':'ok';
  var label=n<0?(n===-1?'Yesterday':(-n)+' days ago'):n===0?'Today':n===1?'Tomorrow':n+' days';
  return h('li',{},
    h('div',{class:'l'},h('strong',{},x.title),h('br'),h('small',{},[x.kind,x.subject].filter(Boolean).join(' · ')+' · due '+shortDate(pdate(x.due)))),
    h('div',{class:'r'},x.ex?h('span',{class:'pill'},'Example'):null,h('span',{class:'pill'+(n<0?'':' '+tone)},label),(!x.ex&&isAdmin())?delBtn(function(){return stores.deadlines.del(x.id)},'Remove deadline'):null));
}
function renderDead(){
  var box=$('#deadList'),s=stores.deadlines;box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading...'));return}
  var items=s.items.filter(function(x){return x.due&&!isNaN(pdate(x.due))}),ex=false;
  if(!items.length){items=EX_DEAD();ex=true}
  var all=items.map(function(x){return Object.assign({},x,{n:daysTo(pdate(x.due))})}).sort(function(a,b){return a.n-b.n});
  var up=all.filter(function(x){return x.n>=0}),past=all.filter(function(x){return x.n<0}).reverse().slice(0,5);
  var ul=h('ul',{class:'rows'});
  up.forEach(function(x){ul.append(dlRow(x))});
  if(!up.length)ul.append(h('li',{},h('span',{class:'muted'},'Nothing due right now.')));
  box.append(ul);
  if(past.length)box.append(h('details',{class:'past'},h('summary',{},'Recently passed'),h('ul',{class:'rows'},past.map(dlRow))));
}
function renderRes(){
  var box=$('#resList'),s=stores.resources;box.replaceChildren();
  if(!s.loaded){box.append(h('p',{class:'muted'},'Loading...'));return}
  var ex=!s.items.length,items=ex?EX_RES:s.items.slice().sort(function(a,b){return a.at-b.at});
  if(ex)box.append(h('p',{class:'draft'},'Starter links. Class officers can add the section’s own.'));
  box.append(h('ul',{class:'rows'},items.filter(function(r){return String(r.url).indexOf('https://')===0}).map(function(r){
    return h('li',{},h('div',{class:'l'},h('a',{href:r.url,target:'_blank',rel:'noopener noreferrer'},r.title),r.note?h('div',{},h('small',{},r.note)):null),
      h('div',{class:'r'},(!r.ex&&isAdmin())?delBtn(function(){return stores.resources.del(r.id)},'Remove link'):null));
  })));
}
var calY=new Date().getFullYear(),calM=new Date().getMonth();
function monthEvents(y,m){
  var out=[],add=function(day,kind,title){out.push({day:day,kind:kind,title:title})};
  if(y===2026&&m===11)add(16,'party','Christmas party');
  HOLIDAYS.forEach(function(x){if(x.m===m)add(x.d,'holiday',x.t)});
  stores.events.items.forEach(function(ev){var d=pdate(ev.date);if(!isNaN(d)&&d.getFullYear()===y&&d.getMonth()===m)add(d.getDate(),ev.kind==='Holiday'?'holiday':'event',ev.title)});
  stores.deadlines.items.forEach(function(dl){var d=pdate(dl.due);if(!isNaN(d)&&d.getFullYear()===y&&d.getMonth()===m)add(d.getDate(),'deadline',dl.title)});
  stores.birthdays.items.forEach(function(b){if(b.month-1===m)add(b.day,'bday',b.name+"'s birthday")});
  return out.sort(function(a,b){return a.day-b.day});
}
var KIND={party:'Party',holiday:'Holiday',deadline:'Deadline',bday:'Birthday',event:'Event'};
function renderCal(){
  var grid=$('#calGrid');grid.replaceChildren();
  $('#calTitle').textContent=new Date(calY,calM,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(d){grid.append(h('div',{class:'dow'},d))});
  var first=new Date(calY,calM,1).getDay(),dim=new Date(calY,calM+1,0).getDate(),evs=monthEvents(calY,calM),t=today0();
  for(var i=0;i<first;i++)grid.append(h('div',{class:'day out'}));
  for(var d=1;d<=dim;d++){
    var de=evs.filter(function(e){return e.day===d}),isT=t.getFullYear()===calY&&t.getMonth()===calM&&t.getDate()===d;
    grid.append(h('div',{class:'day'+(isT?' today':'')},h('span',{class:'n'},d),h('span',{class:'dots'},de.slice(0,5).map(function(e){return h('i',{class:'dot '+e.kind,title:e.title})}))));
  }
  for(var r=(7-((first+dim)%7))%7;r>0;r--)grid.append(h('div',{class:'day out'}));
  var ul=$('#calList');ul.replaceChildren();
  if(!evs.length)ul.append(h('li',{},h('span',{class:'muted'},'Nothing scheduled this month.')));
  evs.forEach(function(e){ul.append(h('li',{},h('div',{class:'l'},h('i',{class:'dot '+e.kind}),' ',h('strong',{},MONTHS[calM]+' '+e.day),' ',e.title),h('div',{class:'r'},h('span',{class:'pill'},KIND[e.kind]))))});
}
function buildTimetable(){
  var dow=new Date().getDay(),col=dow>=1&&dow<=5?dow-1:-1,tb=$('#tt');
  var head=h('tr',{},h('th',{},''),TT_DAYS.map(function(d,i){return h('th',{class:i===col?'today':null},d)}));
  tb.replaceChildren(h('thead',{},head),h('tbody',{},TT.map(function(row,r){
    return h('tr',{},h('th',{},'Period '+(r+1)),row.map(function(c,i){return h('td',{class:i===col?'today':null},c)}));
  })));
}

/* ===== snow.js ===== */
var cv=$('#snow'),cx=cv.getContext('2d'),flakes=[],snowOn=false,raf=0,W=0,Hh=0,fcol='#fff',fc=0;
function mk(r){var s=1+Math.random()*2.6;return{x:Math.random()*W,y:r?Math.random()*Hh:-8,s:s,v:.35+s*.28,p:Math.random()*6.28,a:.45+Math.random()*.55}}
function snowSize(){
  var dpr=Math.min(2,window.devicePixelRatio||1);W=window.innerWidth;Hh=window.innerHeight;
  cv.width=W*dpr;cv.height=Hh*dpr;cx.setTransform(dpr,0,0,dpr,0,0);
  flakes=Array.from({length:Math.min(90,Math.round(W/13))},function(){return mk(true)});
}
function frame(){
  if(!snowOn||document.hidden){raf=0;return}
  if(fc++%120===0)fcol=getComputedStyle(document.documentElement).getPropertyValue('--flake').trim()||'#fff';
  cx.clearRect(0,0,W,Hh);cx.fillStyle=fcol;
  flakes.forEach(function(f){
    f.p+=.012;f.x+=Math.sin(f.p)*.35;f.y+=f.v;
    if(f.x<-8)f.x=W+8;if(f.x>W+8)f.x=-8;
    if(f.y>Hh+8)Object.assign(f,mk(false));
    cx.globalAlpha=f.a;cx.beginPath();cx.arc(f.x,f.y,f.s,0,6.283);cx.fill();
  });
  cx.globalAlpha=1;raf=requestAnimationFrame(frame);
}
function setSnow(on){
  snowOn=on;LS.set('ec:snow',on);
  var b=$('#snowBtn');b.setAttribute('aria-pressed',String(on));b.textContent='Snow: '+(on?'on':'off');
  if(on&&!raf)raf=requestAnimationFrame(frame);
  if(!on){cancelAnimationFrame(raf);raf=0;cx.clearRect(0,0,W,Hh)}
}

/* ===== confetti.js ===== */
var confCv=null,confCx=null,confP=[],confRaf=0;
function confetti(x,y){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(!confCv){confCv=$('#confetti');confCx=confCv.getContext('2d')}
  var dpr=Math.min(2,window.devicePixelRatio||1),W=window.innerWidth,H=window.innerHeight;
  if(confCv.width!==Math.round(W*dpr)||confCv.height!==Math.round(H*dpr)){confCv.width=Math.round(W*dpr);confCv.height=Math.round(H*dpr)}
  confCx.setTransform(dpr,0,0,dpr,0,0);
  x=x==null?W/2:x;y=y==null?H*.35:y;
  var cs=getComputedStyle(document.documentElement);
  var cols=['--accent','--deco2','--deco3','--deco4','--deco1'].map(function(k){return cs.getPropertyValue(k).trim()||'#ff6fa0'});
  for(var i=0;i<80;i++){
    var a=-Math.PI/2+(Math.random()-.5)*2.4,v=5+Math.random()*8;
    confP.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.random()*6.28,vr:(Math.random()-.5)*.4,w:5+Math.random()*6,h:3+Math.random()*4,c:cols[i%cols.length],life:0});
  }
  if(!confRaf)confRaf=requestAnimationFrame(confFrame);
}
function confFrame(){
  var W=window.innerWidth,H=window.innerHeight;
  confCx.clearRect(0,0,W,H);
  confP=confP.filter(function(p){return p.y<H+20&&p.life<260});
  confP.forEach(function(p){
    p.life++;p.vy+=.28;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;
    confCx.save();confCx.translate(p.x,p.y);confCx.rotate(p.r);confCx.fillStyle=p.c;confCx.fillRect(-p.w/2,-p.h/2,p.w,p.h);confCx.restore();
  });
  if(confP.length)confRaf=requestAnimationFrame(confFrame);else{confRaf=0;confCx.clearRect(0,0,W,H)}
}

/* ===== main.js ===== */
var capsReady=false;
function renderAll(){renderSchedule();renderWishes();renderGallery();renderBdays();renderNotes();renderAnn();renderDead();renderRes();renderCal();renderChat()}
function buildForms(){
  form($('#wishForm'),[{name:'name',label:'Your name',required:1,remember:1,locked:1,len:40},{name:'wish',label:'Your wish',required:1,len:100,ph:'e.g. a sketchbook, a gift card'}],'Add wish',function(d){return stores.wishes.add(d)},{gate:1,lock:'Log in to add your wishes.'});
  form($('#bdayForm'),[
    {name:'name',label:'Name',required:1,remember:1,locked:1,len:40},
    {name:'month',label:'Month',type:'select',required:1,options:MONTHS.map(function(m,i){return [String(i+1),m]})},
    {name:'day',label:'Day',type:'number',required:1,min:1,maxv:31}],'Add birthday',function(d){
      var m=Number(d.month),day=Number(d.day);
      if(!(day>=1&&day<=new Date(2024,m,0).getDate()))throw bad('That day does not exist in '+MONTHS[m-1]+'.');
      return stores.birthdays.add({name:d.name,month:m,day:day});
    },{gate:1,lock:'Log in to add your birthday.'});
  form($('#noteForm'),[
    {name:'name',label:'From (optional)',remember:1,len:40,ph:'Leave blank to stay anonymous'},
    {name:'to',label:'To (optional)',len:40,ph:'Everyone, a teacher, a friend'},
    {name:'text',label:'Your message',type:'textarea',required:1,len:240,wide:1}],'Post note',function(d){return stores.notes.add({name:d.name,to:d.to,text:d.text})},{gate:1,lock:'Log in to leave a note.'});
  buildChat();
  var sel=$('#upAlbum');if(!sel.children.length)ALBUMS.forEach(function(a){sel.append(h('option',{value:a},a))});
  $('#upName').value=auth.name||LS.get('ec:name','');$('#upName').readOnly=!!auth.name;
}
function applyAuth(){
  var b=$('#loginBtn');
  b.textContent=auth.name?'Hi, '+auth.name+' · Log out':'Log in';
  b.classList.toggle('primary',!auth.name);
  if(auth.name)LS.set('ec:name',auth.name);
  buildForms();
  if(!auth.name)$('#upForm').hidden=true;
  if(capsReady){setUploadUI();buildAdminForms()}
  renderAll();
  if(!$('#lb').hidden)renderRx();
}
function buildAdminForms(){
  var show=isAdmin();
  $('#adminNote').hidden=show;
  ['annForm','deadForm','calForm','resForm'].forEach(function(id){$('#'+id).replaceChildren()});
  if(!show)return;
  form($('#annForm'),[{name:'title',label:'Title',required:1,len:80},{name:'body',label:'Details',type:'textarea',required:1,len:400,wide:1}],'Post announcement',function(d){return stores.announcements.add(d)});
  form($('#deadForm'),[
    {name:'title',label:'What is due',required:1,len:80},{name:'subject',label:'Subject',len:40},
    {name:'kind',label:'Type',type:'select',options:[['Project','Project'],['Exam','Exam'],['Quiz','Quiz'],['Other','Other']]},
    {name:'due',label:'Due date',type:'date',required:1}],'Add deadline',function(d){return stores.deadlines.add(d)});
  form($('#calForm'),[
    {name:'title',label:'Event',required:1,len:80},{name:'date',label:'Date',type:'date',required:1},
    {name:'kind',label:'Type',type:'select',options:[['Event','Event'],['Holiday','Holiday']]}],'Add to calendar',function(d){return stores.events.add(d)});
  form($('#resForm'),[
    {name:'title',label:'Title',required:1,len:60},{name:'url',label:'Link (https://...)',type:'url',required:1},{name:'note',label:'Note',len:100}],'Add link',function(d){
      if(d.url.indexOf('https://')!==0)throw bad('Links must start with https://');
      return stores.resources.add(d);
    });
}
function setBanner(){
  var b=$('#banner'),msg='';
  if(!db&&!rt)msg='Posts here are saved on this device only. To share live with the whole class, add your Firebase address in script.js.';
  else if(readOnly&&!canAdmin)msg='You can view everything here. Ask the site owner for Contributor access to add wishes, photos and messages.';
  b.textContent=msg;b.hidden=!msg;
}
function setUploadUI(){
  var ok=!!assetsApi||rt,note=$('#upNote');
  $('#addBtn').disabled=!ok;
  note.hidden=ok||readOnly;
  note.textContent='Photo uploads are not available for your account yet. Ask the site owner to share this page with you as a Contributor.';
  if(!ok)$('#upForm').hidden=true;
}
function init(){
  /* static, no-capability setup first so the page is complete at rest */
  var tt=$('h1'),ttx=tt.textContent;
  tt.setAttribute('aria-label',ttx);
  tt.replaceChildren.apply(tt,ttx.split('').map(function(c,i){return h('span',{class:'ch','aria-hidden':'true',style:'--i:'+i},c)}));
  wireAuth();applyAuth();chatWatch();buildTimetable();
  $('#partyBtn').addEventListener('click',function(e){var r=e.currentTarget.getBoundingClientRect();confetti(r.left+r.width/2,r.top)});
  makeTabs($('#albumTabs'),['All'].concat(ALBUMS),0,function(i){album=i===0?'All':ALBUMS[i-1];renderGallery()});
  var panels=[0,1,2,3,4].map(function(i){return $('#pn-'+i)});
  makeTabs($('#schoolTabs'),['Announcements','Deadlines','Calendar','Timetable','Study links'],0,function(i){panels.forEach(function(p,j){p.hidden=j!==i})});
  var tgt={wishes:[renderWishes],notes:[renderNotes],birthdays:[renderBdays,renderCal],photos:[renderGallery,function(){
      if(!$('#lb').hidden){lbList=lbList.filter(function(p){return stores.photos.items.some(function(x){return x.id===p.id})});if(lbI>=lbList.length)lbI=0;showLb()}}],
    reactions:[renderGallery,function(){if(!$('#lb').hidden)renderRx()}],announcements:[renderAnn],deadlines:[renderDead,renderCal],resources:[renderRes],events:[renderCal],chat:[renderChat]};
  Object.keys(tgt).forEach(function(k){stores[k].on(function(){tgt[k].forEach(function(f){f()})})});
  renderAll();tick();setInterval(tick,1000);setInterval(renderSchedule,30000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){tick();renderSchedule();if(snowOn&&!raf)raf=requestAnimationFrame(frame)}});

  /* snow */
  snowSize();var resizeT=0;window.addEventListener('resize',function(){clearTimeout(resizeT);resizeT=setTimeout(snowSize,200)});
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  setSnow(LS.get('ec:snow',!reduce));
  $('#snowBtn').addEventListener('click',function(){setSnow(!snowOn)});

  /* calendar nav */
  $('#calPrev').addEventListener('click',function(){calM--;if(calM<0){calM=11;calY--}renderCal()});
  $('#calNext').addEventListener('click',function(){calM++;if(calM>11){calM=0;calY++}renderCal()});
  $('#calToday').addEventListener('click',function(){var n=new Date();calY=n.getFullYear();calM=n.getMonth();renderCal()});

  /* gallery controls */
  $('#addBtn').addEventListener('click',function(){var f=$('#upForm');if(f.hidden)openUpload();else f.hidden=true});
  $('#playBtn').addEventListener('click',function(){var l=photosShown();if(l.length)openLb(l,0,true)});
  $('#upForm').addEventListener('submit',function(e){
    e.preventDefault();if((!assetsApi&&!rt)||!auth.name)return;
    var files=Array.prototype.slice.call($('#upFiles').files);if(!files.length)return;
    var btn=$('#upGo'),st=$('#upStat'),name=$('#upName').value.trim(),alb=$('#upAlbum').value,cap=$('#upCap').value.trim(),ok=0;
    LS.set('ec:name',name);btn.disabled=true;
    files.reduce(function(chain,file,i){
      return chain.then(function(){
        st.textContent='Uploading '+(i+1)+' of '+files.length+'...';
        return uploadPhoto(file).then(function(id){return stores.photos.add({album:alb,caption:cap,asset:id,name:name})})
          .then(function(){ok++},function(){toast('Could not upload '+file.name+'.')});
      });
    },Promise.resolve()).then(function(){
      st.textContent=ok?'Added '+ok+' photo'+(ok>1?'s':'')+'.':'';
      btn.disabled=false;$('#upFiles').value='';$('#upCap').value='';
    });
  });

  /* lightbox */
  $('#lbClose').addEventListener('click',closeLb);
  $('#lbPrev').addEventListener('click',function(){step(-1)});
  $('#lbNext').addEventListener('click',function(){step(1)});
  $('#lbPlay').addEventListener('click',function(){if(lbTimer)stopPlay();else startPlay()});
  $('#lbDel').addEventListener('click',function(){
    var p=lbList[lbI],b=$('#lbDel');if(!p)return;
    if(!lbDelArm){lbDelArm=1;b.textContent='Tap again to remove';setTimeout(function(){lbDelArm=0;b.textContent='Remove photo'},3000);return}
    stores.photos.del(p.id).then(function(){if(rt)rtReq('DELETE','/img/'+p.asset).catch(function(){});if(assetsApi&&assetsApi.delete)assetsApi.delete(p.asset).catch(function(){})}).catch(function(){toast('Could not remove that photo.')});
  });
  var sx=null,stage=$('#lbStage');
  stage.addEventListener('pointerdown',function(e){sx=e.clientX});
  stage.addEventListener('pointerup',function(e){if(sx==null)return;var dx=e.clientX-sx;sx=null;if(Math.abs(dx)>50)step(dx<0?1:-1)});
  document.addEventListener('keydown',function(e){
    var lb=$('#lb');if(lb.hidden)return;
    if(e.key==='Escape')closeLb();
    else if(e.key==='ArrowLeft')step(-1);
    else if(e.key==='ArrowRight')step(1);
    else if(e.key==='Tab'){
      var f=Array.prototype.filter.call(lb.querySelectorAll('button'),function(b){return !b.hidden&&!b.disabled});
      if(!f.length)return;var a=f[0],z=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}
      else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
    }
  });

  /* capabilities: resolved after first paint, page works without them */
  var use=function(n){return (window.claude&&window.claude.use)?window.claude.use(n).catch(function(){return null}):Promise.resolve(null)};
  Promise.all([use('db'),use('user'),use('assets')]).then(function(r){
    db=r[0];userApi=r[1];assetsApi=r[2];
    var job=Promise.resolve();
    if(userApi)job=Promise.all([userApi.id(),userApi.canEdit(),userApi.can('data.write')]).then(function(v){me.id=v[0];canAdmin=!!v[1];readOnly=v[2]===false}).catch(function(){});
    return job;
  }).then(function(){
    if(!db){me.id=deviceId();canAdmin=false;readOnly=false;assetsApi=null;if(FIREBASE_URL){rt=true;FB.base=String(FIREBASE_URL).replace(/\/+$/,'')}}
    document.body.classList.toggle('ro',readOnly&&!canAdmin);
    capsReady=true;setBanner();applyAuth();
    Object.keys(stores).forEach(function(k){stores[k].connect()});
    if(db)setLive(true);
    renderAll();
  });
}
init();
})();
