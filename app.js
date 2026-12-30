import {googleMapsUrl,travelMap,keepPhotos,ideaTypes,destination,idea,reorderPlaces,searchPlaces,aiBrief,normalize,reconcile,upcomingDates,daysApart,shiftDay,monday,occasionsBetween,schedule,plansFor,planKeys,categoryProblem,changeCategories,categoryIcons,scenes,colors,currencies,prices,occasions,uid,clone,pad,ymd,today,validDate,dayLabel,age,dates,person,gift,firstRun,numeric,amount,cash,price,total,fold,urlOf,host,rateValid,complete,parseRates,selectGifts,validate,csvOut,readBackup} from './core.js'
import {ic} from './icons.js'
const $=(s,b=document)=>b.querySelector(s), $$=(s,b=document)=>[...b.querySelectorAll(s)]
const app=$('#app'),layer=$('#layer'),toast=$('#toast'),curtain=$('#curtain')
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const img=x=>esc(x)
const findP=id=>state.people.find(p=>p.id===id), findG=id=>state.gifts.find(g=>g.id===id)
const wide=matchMedia('(min-width: 820px)')
// In standalone WebKit the bottom of the drawable viewport can be above
// the bottom of the screen. Always fit the dock inside the smaller viewport.
function fitHomeScreen(){
 if(wide.matches)return
 const root=document.documentElement,v=window.visualViewport
 const height=Math.floor(Math.min(root.clientHeight,innerHeight,
  v&&Math.abs(v.scale-1)<.01&&v.height>0?v.height:Infinity))
 if(height<=0)return
 // Some Home Screen launches already exclude an entire status-bar strip
 // below the content. Count that space once, and keep a small edge gap.
 const top=parseFloat(getComputedStyle(root).getPropertyValue('--safeT'))||0
 const gap=screen.height-height
 const clipped=navigator.standalone===true&&top>0&&screen.height>screen.width&&
  Math.abs(root.clientWidth-screen.width)<2&&Math.abs(gap-top)<2
 app.style.setProperty('--visible-height',height+'px')
 app.style.setProperty('--outside-bottom',(clipped?gap:0)+'px')
}
fitHomeScreen()
window.addEventListener('pageshow',fitHomeScreen)
window.addEventListener('resize',fitHomeScreen)
window.visualViewport?.addEventListener('resize',fitHomeScreen)
const blank=()=>({order:'new',min:'',max:'',from:'',to:'',priority:false})
let state,db,storeType='memory',pid='',category='',status='open',filter=blank(),query='',modal='',draft=null,confirmAction,undoAction,timer,focusBefore,offline=false,busy=false,homeScroll=0
const dbkey='wishes.weekly.1'
const appVersion='2.5.1'
function openDB(){
 return new Promise((ok,no)=>{
  const req=indexedDB.open(dbkey,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('wishes')
  req.onerror=req.onblocked=()=>no(req.error)
  req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();const r=db.transaction('wishes').objectStore('wishes').get('data');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}
 })
}
let baseline=null,stamp='',inFlight=0,stale=false,refreshAfterMerge=false,channel
try{channel=new BroadcastChannel(dbkey)}catch{}
const snapshot=d=>typeof structuredClone==='function'?structuredClone(d):clone(d)
function unpack(raw){
 if(!raw)return null
 const {_stamp,...body}=raw
 return normalize(body)
}
function save(restore=false){
 const mine=snapshot(state),prior=baseline,expected=stamp,token=uid()
 if(storeType==='memory')return Promise.reject(Error('No storage'))
 baseline=mine;stamp=token;inFlight++
 return new Promise((ok,no)=>{
  let record=mine,conflict=null,overlap=false
  const prepare=raw=>{
   if(raw&&(raw._stamp||'')!==expected){
    overlap=true
    const latest=unpack(raw)
    record=reconcile(prior,mine,latest,restore)
    if(!record){conflict=raw;return null}
   }
   return {...record,_stamp:token}
  }
  const finish=()=>{
   if(conflict){
    if(stamp===token){
     stamp=conflict._stamp||'';baseline=unpack(conflict)
     if(!restore){state=snapshot(baseline);revision++;closeSheet();render()}
    }
    no(Error('Newer changes'));return
   }
   if(overlap&&stamp===token){
    baseline=record
    if(!modal){state=snapshot(record);render()}else{stale=true;refreshAfterMerge=true}
   }
   channel?.postMessage(token)
   ok()
  }
  if(storeType==='local'){
   const raw=prepare(JSON.parse(localStorage.getItem(dbkey)||'null'))
   if(raw)localStorage.setItem(dbkey,JSON.stringify(raw))
   finish();return
  }
  const t=db.transaction('wishes','readwrite'),store=t.objectStore('wishes'),r=store.get('data')
  r.onsuccess=()=>{try{const raw=prepare(r.result);if(raw)store.put(raw,'data')}catch{t.abort()}}
  t.oncomplete=finish
  t.onabort=t.onerror=()=>no(t.error||Error('Write failed'))
 }).catch(err=>{
  if(stamp===token){stamp=expected;baseline=prior}
  throw err
 }).finally(()=>{inFlight--;if(stale&&!inFlight&&!modal)syncWindow()})
}
function persist(){return save().catch(e=>notify(e.message==='Newer changes'?'Another window changed this item. Its newer version was kept. Please retry.':'Not saved on this device. Export JSON now.',null,8000))}
async function syncWindow(){
 if(!state||storeType==='memory')return
 if(modal||inFlight){stale=true;return}
 stale=false
 const expected=stamp
 try{
  const fresh=storeType==='local'?JSON.parse(localStorage.getItem(dbkey)||'null'):await new Promise((ok,no)=>{
   const request=db.transaction('wishes').objectStore('wishes').get('data')
   request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error)
  })
  if(!fresh||expected!==stamp)return
  if(inFlight||modal){stale=true;return}
  if((fresh._stamp||'')===stamp&&!refreshAfterMerge)return
  refreshAfterMerge=false
  const masked=state.prefs.mask
  stamp=fresh._stamp||'';baseline=unpack(fresh);state=snapshot(baseline)
  if(masked)state.prefs.mask=true
  revision++;undoAction=null;toast.hidden=true;render()
 }catch{stale=true}
}
if(channel)channel.onmessage=()=>syncWindow()
window.addEventListener('storage',e=>{if(e.key===dbkey)syncWindow()})
function notify(msg,undo=null,ms=undo?6500:3000){
 clearTimeout(timer);undoAction=undo
 toast.innerHTML=`<span>${esc(msg)}</span>${undo?'<button data-act="undo">Undo</button>':''}`
 toast.hidden=false
 timer=setTimeout(()=>{toast.hidden=true;undoAction=null},ms)
}
const action=(a,inner,cl='',id='',aria='')=>`<button type="button" class="${cl}" data-act="${a}" data-id="${esc(id)}" ${aria?'aria-label="'+esc(aria)+'" title="'+esc(aria)+'"':''}>${inner}</button>`
const icon=(a,i,label,id='',cl='',size=24)=>action(a,ic(i,size),'icon '+cl,id,label)
const eye=()=>icon('privacy',state.prefs.mask?'EyeOff':'Eye',state.prefs.mask?'Show private details':'Hide private details','','',22)
const plus=(act,id='')=>icon(act,'Plus','Add'+(act==='newgift'?' a gift':''),id,'plus',31)
let selected=today(),currentDay=selected
const planLabels={remindOn:'Review',buyOn:'Buy',giveOn:'Give'}
const planIcons={remindOn:'Bell',buyOn:'ShoppingBag',giveOn:'Gift'}
const preferLess=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.2,.82,.22,1)'
const animate=(el,frames,duration=330,easing=ease)=>!preferLess.matches&&el?.animate?.(frames,{duration,easing})
const dateText=(day,format)=>new Date(day+'T12:00:00').toLocaleDateString('en-GB',format)
const shortDay=day=>dayLabel(day,day.slice(0,4)!==currentDay.slice(0,4))
const theme=(i,preview=false)=>`--tone:${colors[preview||state.prefs.gradients?i:6]};--fill:var(--mix${preview||state.prefs.gradients?i:6})`
const initials=name=>name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()
function face(p,cl='',hide=state.prefs.mask){
 return `<span class="avatar ${cl}">${hide||(!p.photo&&p.id==='me'&&p.name==='Me')?ic('UserRound',29):p.photo?`<img src="${img(p.photo)}" alt="">`:esc(initials(p.name))}</span>`
}
const countdown=n=>n===0?'today':n===1?'tomorrow':'in '+n+' days'
function personCard(p){
 const hide=state.prefs.mask
 const events=hide?[]:occasionsBetween(p,currentDay,shiftDay(currentDay,7))
 const next=events[0]
 const info=next?`<span class="upcoming">${ic(next.icon,15)}<span>${esc(next.label)} ${countdown(daysApart(currentDay,next.date))}</span>${events.length>1?`<small>+${events.length-1}</small>`:''}</span>`:''
 const title=`<span class="identity"><span class="name"><b>${hide?'*****':esc(p.name)}</b>${!hide&&p.id==='me'&&p.name.toLowerCase()!=='me'?'<small>Me</small>':''}</span>${info}</span>`
 return `<article class="person ${next?'soon':''} ${pid===p.id?'chosen':''}" style="${theme(hide?6:p.scene)}">
 ${action('person',face(p)+title+ic('ChevronRight',19),'openperson',p.id)}
 </article>`
}
function weekRow(start,neighbor=false){
 const events=state.prefs.mask?[]:schedule(state,start,shiftDay(start,6))
 return `<div class="week" ${neighbor?'inert aria-hidden="true"':''}>${Array.from({length:7},(_,i)=>{
  const d=shiftDay(start,i),lit=d===selected,now=d===currentDay
  const onDay=events.filter(e=>e.date===d)
  const plan=onDay.some(e=>e.key),special=onDay.some(e=>!e.key)
  const label=dateText(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(plan?', planned items':'')+(special?', special date':'')
  return `<button type="button" class="weekday ${lit?'lit':''} ${now?'now':''}" data-act="daypick" data-id="${d}" aria-label="${label}" aria-pressed="${lit}" ${now?'aria-current="date"':''}>${lit?'<u class="selection"></u>':''}<span>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span><b>${+d.slice(8)}</b><i>${plan?'<em></em>':''}${special?'<em class="special"></em>':''}</i></button>`
 }).join('')}</div>`
}
function calendar(){
 const d=monday(selected)
 return `<section class="weekview" aria-label="Weekly calendar">
 <header class="mast"><label class="month"><h1>${dateText(selected,{month:'long'})} <span>${selected.slice(0,4)}</span></h1>${ic('ChevronDown',16)}<input type="date" name="jump" min="1901-01-01" max="9998-12-31" aria-label="Jump to date" value="${selected}"></label>
 <div class="tools">${action('today','Today','today')}${eye()}</div></header>
 <div class="pager">${icon('weekprev','ChevronLeft','Previous week','','weekarrow',19)}
 <div class="viewport"><div class="track">${weekRow(shiftDay(d,-7),true)}${weekRow(d)}${weekRow(shiftDay(d,7),true)}</div></div>
 ${icon('weeknext','ChevronRight','Next week','','weekarrow',19)}</div>
 ${agenda()}</section>`
}
function agendaItem(item){
 const p=findP(item.person),g=item.key&&findG(item.id)
 const late=item.date<selected
 const main=g?g.title:p.name
 const meta=g?planLabels[item.key]+' · '+p.name:item.label
 const glyph=ic(g?planIcons[item.key]:item.icon,21)
 const iconText=`<span class="agendaicon">${glyph}</span><span class="agendaTitle"><b>${esc(main)}</b><span>${esc(meta)}${late?`<i> · Overdue ${shortDay(item.date)}</i>`:''}</span></span>`
 return `<div class="task ${item.key||'occasion'} ${late?'late':''}">${action(g?'detail':'person',iconText,'taskmain',g?g.id:p.id)}${g?icon(item.key==='buyOn'?'buy':item.key==='remindOn'?'reviewed':'given', 'Circle',item.key==='buyOn'?'Mark as bought':item.key==='remindOn'?'Mark as reviewed':'Mark as given',g.id,'checkplan',23):icon('person','ChevronRight','Open profile',p.id,'openplan',18)}</div>`
}
function agenda(){
 if(state.prefs.mask)return `<div class="agenda emptyplan">${action('privacy',ic('EyeOff',18)+'Private','quiet')}</div>`
 const events=schedule(state,selected,selected,selected===currentDay).sort((a,b)=>Number(a.date<selected)-Number(b.date<selected))
 const label=selected===currentDay?'today':shortDay(selected)
 if(!events.length)return `<div class="agenda emptyplan"><span>${ic('CalendarCheck',19)}No plans ${label}</span>${action('schedule',ic('Plus',17)+'Schedule','quiet')}</div>`
 const renderRows=items=>items.map(agendaItem).join('')
 return `<div class="agenda" aria-live="polite">${renderRows(events.slice(0,3))}${events.length>3?`<details><summary>Show ${events.length-3} more</summary>${renderRows(events.slice(3))}</details>`:''}</div>`
}
function people(){
 return `<section class="pane directory">${calendar()}
 <div class="peoplehead"><h2>People</h2>${icon('newperson','UserRoundPlus','Add person','','',21)}</div>
 <div class="stack">${state.people.map(personCard).join('')}</div>
 </section>`
}
function nav(){
 return `<nav class="dock" aria-label="Main"><div class="navlinks">${action('search',ic('Search',22)+'<span>Search</span>','find','','Search everyone')}${icon('places','Plane','Travel','','',23)}${icon('priorities','Star','Priority wishes','','',22)}${icon('settings','Ellipsis','Settings and backups','','',25)}</div>${plus('add')}</nav>`
}
function profile(p){
 const hide=state.prefs.mask
 const ds=hide?[]:upcomingDates(p,currentDay)
 return `<header class="profiletop">${action('home',ic('ChevronLeft',22)+'People','back')}<div class="tools">${wide.matches?'':eye()}${action('editperson','Edit','edit',p.id,'Edit profile')}</div></header>
 <div class="hero" style="${theme(hide?6:p.scene)}">
 <div class="bio">
 ${action('editperson',face(p),'picture',p.id,'Change profile picture')}
 <div class="who"><h2>${hide?'*****':esc(p.name)}</h2>
 ${hide?'<p>******</p>':p.birth?`<p>${dayLabel(p.birth,true)} <span>·</span> ${age(p.birth)} yrs</p>`:p.id==='me'?'<p>My wishlist</p>':''}</div>
 </div>
 ${hide?'':ds.length?`<div class="dates">${ds.map(e=>action('editperson',ic(e.icon,16)+`<span>${esc(e.label)}</span><b>${dayLabel(e.date)}</b>`,'day '+(daysApart(currentDay,e.date)<=7?'near':''),p.id)).join('')}</div>`:action('editperson',ic('CalendarHeart',17)+'Add special dates','dateadd',p.id)}
 </div>`
}
const filtered=(f=filter)=>Object.entries(blank()).some(([k,v])=>v!==f[k])||!!f.cat
const categoryNames=()=>state.categories.map(c=>c.name)
const categorySymbol=name=>state.categories.find(c=>c.name===name)?.icon||'Package'
function catbar(){
 if(state.prefs.mask)return '<div class="categories" hidden></div>'
 const tabs=[{name:''},...state.categories].map(({name,icon:symbol})=>action('cat',(symbol?ic(symbol,17):'')+'<span>'+esc(name||'All')+'</span>',category===name?'current':'',name)).join('')
 return `<div class="catBar"><div class="categories" aria-label="Categories">${tabs}</div>${icon('managecategories','Pencil','Edit categories','','catEdit',18)}</div>`
}
function links(g){
 return g.links.length?`<div class="links">${g.links.map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${ic('Link',14)}<span>${esc(l.label||host(l.url))}</span></a>`).join('')}</div>`:''
}
function money(g){
 const v=price(g,state.prefs.rates)
 return `<div class="price ${!numeric(g.kind)&&!g.bought?'soft':''}"><b>${esc(v.label)}</b>${v.foreign?action(v.value===null?'rates':'update',esc(v.eur)+ic('RefreshCw',14),'convert','','Update exchange rates'):''}</div>`
}
function categoryBadge(g){
 const symbol=categorySymbol(g.category),index=categoryIcons.indexOf(symbol)%7
 const ink=['#ffbe8e','#9ad9ff','#c5b2ff','#ffafc8','#8eefda','#c7e89a','#d7dde9'][index]
 return `<span class="badge" style="--ink:${ink}" aria-label="${esc(g.category)}" title="${esc(g.category)}">${ic(symbol,23)}</span>`
}
function giftCard(g,global=false){
 const p=findP(g.person)
 if(state.prefs.mask)return `<article class="gift private"><span class="badge">${ic('Gift',22)}</span><div><h3>*******</h3><span>*****</span></div></article>`
 return `<article class="gift" style="${theme(p.scene)}">
 ${action('detail','', 'hit',g.id,'View '+g.title)}
 ${categoryBadge(g)}
 <div class="giftinfo">
 <h3>${esc(g.title)}</h3>
 <div class="metadata">${global?`<strong>${esc(p.name)}</strong> · `:''}Added ${dayLabel(g.added,g.added.slice(0,4)!==today().slice(0,4))}</div>
 </div>
 ${g.note?`<span class="excerpt">${esc(g.note)}</span>`:''}
 <div class="commerce">${money(g)}${links(g)}</div>
 ${g.bought?`<span class="purchase">${ic('Check',14)}Bought ${dayLabel(g.bought,true)}</span>`:''}
 <div class="giftPlans">${planButton(g)}</div>
 <div class="shortcuts">
 ${action('star',ic('Star',21,g.star),'icon '+(g.star?'gold':''),g.id,g.star?'Remove priority':'Make priority')}
 ${icon('buy',g.bought?'CircleCheck':'ShoppingBag',g.bought?'Edit purchase':'Mark as bought',g.id,g.bought?'mint':'',19)}
 </div>
 </article>`
}
function listHTML(list,global){
 if(!list.length)return `<section class="empty">${ic('Gift',36)}<h3>${filtered()||category?'No matches':status==='bought'?'No purchases yet':status==='star'?'No priorities yet':'No wishes yet'}</h3>${filtered()||category?action('clear','Clear filters','text'):status==='open'?action('newgift','Add a wish','text',global?'':pid):''}</section>`
 return list.map(g=>giftCard(g,global)).join('')
}
function wishlist(p){
 const list=selectGifts(state,{pid:p.id,status,cat:category,...filter})
 const est=total(state.gifts.filter(g=>g.person===p.id&&!g.bought),state.prefs.rates)
 return `<section class="pane wishpane profile">${profile(p)}
 <div class="sectiontitle">
 <div class="listname"><div class="switches">${[['open','Wishlist'],['bought','Bought']].map(([v,n])=>action('status',n,status===v?'active':'',v)).join('')}</div>
 ${status==='open'&&!state.prefs.mask&&est?`<small>${esc(est)}</small>`:''}</div>
 ${icon('filter','SlidersHorizontal','Filter and sort','',filtered()?'tinted':'',21)}${plus('newgift',p.id)}</div>
 ${catbar()}
 <div class="giftlist">${listHTML(list,false)}</div>
 </section>`
}
function resetFilter(){status='open';category='';filter=blank()}
let morePlans=false
function positionList(section,y,expanded){
 const details=$('.agenda details',section)
 if(details)details.open=expanded
 section.scrollTop=y
}
function render(reset=false){
 if(category&&!categoryNames().includes(category))category=''
 if(globalFilter.cat&&!categoryNames().includes(globalFilter.cat))globalFilter.cat=''
 cancelEdge()
 const directory=$('.directory')
 const x=$('.categories')?.scrollLeft||0,r=$('.wishpane')?.scrollTop||0
 const y=directory?.scrollTop??homeScroll,expanded=directory?!!$('.agenda details',directory)?.open:morePlans
 if(pid&&!findP(pid))pid=''
 if(wide.matches&&!pid)pid=state.people[1]?.id||'me'
 app.className=pid?'viewProfile':''
 app.innerHTML=`<div class="layout">${wide.matches||!pid?people():''}${pid?wishlist(findP(pid)):''}${wide.matches||!pid?nav():''}</div>`
 if($('.directory'))positionList($('.directory'),y,expanded)
 if(!reset&&$('.wishpane')){$('.wishpane').scrollTop=r;$('.categories').scrollLeft=x}
}
function navigate(id='',interactive=false){
 const previous=pid
 if(!wide.matches&&!pid){
  homeScroll=$('.directory')?.scrollTop||0
  morePlans=!!$('.agenda details')?.open
 }
 if(!wide.matches&&id)rememberProfile(id)
 if(!id&&previous&&history.state?.wishesView==='profile')history.back()
 if(interactive){
  pid='';resetFilter();render(true)
  return
 }
 const source=previous&&!wide.matches?$('.picture .avatar'):$(`.stack [data-act=person][data-id="${id}"] .avatar`,app)
 const before=source?.getBoundingClientRect()
 closeSheet();pid=id;resetFilter();render(true)
 const pane=pid?$('.wishpane'):$('.directory')
 const dest=pid?$('.picture .avatar'):$(`.stack [data-act=person][data-id="${previous}"] .avatar`,app)
 const to=dest?.getBoundingClientRect()
 const offset=wide.matches?14:pid?48:-32
 animate(pane,[{opacity:.3,transform:`translate3d(${offset}px,0,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],380)
 if(!wide.matches&&before&&before.top>=0&&before.bottom<=window.innerHeight&&!preferLess.matches){
  if(!dest)return
  if(to.bottom>innerHeight||to.top<0)return
  const ghost=dest.cloneNode(true)
  Object.assign(ghost.style,{position:'fixed',zIndex:3,pointerEvents:'none',left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px',transformOrigin:'top left'})
  ghost.setAttribute('aria-hidden','true')
  ghost.classList.add('movingPhoto')
  ghost.style.color=getComputedStyle(dest).color
  document.body.append(ghost);dest.style.visibility='hidden'
  const f=animate(ghost,[{transform:`translate3d(${before.left-to.left}px,${before.top-to.top}px,0) scale(${before.width/to.width})`},{transform:'none'}],380)
  const finish=()=>{ghost.remove();dest.style.visibility=''}
  if(f)f.onfinish=f.oncancel=finish;else finish()
 }
}
// WebKit may handle the very first pixels of a swipe itself. Keep that
// navigation inside Wishes without putting a person's name or ID in the URL.
let lastProfile='',edge=null,blockDragClick=false
function rememberProfile(id){
 lastProfile=id
 if(history.state?.wishesView!=='profile'){
  try{history.pushState({wishesView:'profile'},'')}catch{}
 }
}
window.addEventListener('popstate',()=>{
 if(wide.matches||!state)return
 if(modal||!curtain.hidden){
  if(pid)rememberProfile(pid)
  return
 }
 if(history.state?.wishesView==='profile'){
  if(!pid&&lastProfile&&findP(lastProfile))navigate(lastProfile)
 }else if(pid)navigate()
})
function cancelEdge(){
 const g=edge
 if(!g)return
 edge=null
 g.motion?.cancel()
 if(!g.shade)return
 g.page.classList.remove('draggingBack')
 g.page.style.removeProperty('transform')
 g.shade.remove();g.list.remove();g.dock.remove()
}
function revealPeople(g){
 const layout=g.page.parentElement
 layout.insertAdjacentHTML('beforeend',people()+nav()+'<div class="returnShade" aria-hidden="true"></div>')
 g.list=$('.directory',layout);g.dock=$('.dock',layout);g.shade=$('.returnShade',layout)
 g.list.inert=g.dock.inert=true
 positionList(g.list,homeScroll,morePlans)
 g.page.classList.add('draggingBack')
 if(g.page.hasPointerCapture?.(g.id)===false){
  try{g.page.setPointerCapture(g.id)}catch{}
 }
}
app.addEventListener('pointerdown',e=>{
 if(!e.isPrimary){cancelEdge();return}
 if(edge?.motion)return
 blockDragClick=false
 if(wide.matches||!pid||modal||!curtain.hidden||e.button!==0||e.clientX>32)return
 const page=e.target.closest('.profile')
 if(!page||e.target.closest('.categories,input,textarea,select'))return
 edge={page,id:e.pointerId,x:e.clientX,y:e.clientY,width:page.clientWidth,dx:0,time:e.timeStamp,speed:0}
})
window.addEventListener('pointermove',e=>{
 const g=edge
 if(!g||g.id!==e.pointerId||g.motion)return
 const dx=e.clientX-g.x,dy=Math.abs(e.clientY-g.y)
 if(!g.shade){
  if(Math.max(Math.abs(dx),dy)<9)return
  if(dx<dy*1.35||dx<0)return cancelEdge()
  revealPeople(g)
 }
 const next=Math.max(0,Math.min(dx,g.width))
 if(e.timeStamp>g.time)g.speed=(next-g.dx)/(e.timeStamp-g.time)
 g.dx=next;g.time=e.timeStamp
 g.page.style.transform='translate3d('+next+'px,0,0)'
 g.shade.style.opacity=String(.28*(1-next/g.width))
})
function endEdge(e){
 const g=edge
 if(!g||g.id!==e.pointerId||g.motion)return
 if(!g.shade)return cancelEdge()
 blockDragClick=true
 const flick=g.dx>=58&&g.speed>.55&&e.timeStamp-g.time<110
 const done=e.type==='pointerup'&&(g.dx>=g.width*.4||flick)
 const finish=()=>{
  if(edge!==g)return
  if(done)navigate('',true)
  else cancelEdge()
 }
 const to=done?g.width:0
 const duration=150+110*Math.abs(g.dx-to)/g.width
 g.motion=animate(g.page,[{transform:g.page.style.transform},{transform:'translate3d('+to+'px,0,0)'}],duration)
 if(!g.motion)return finish()
 animate(g.shade,[{opacity:g.shade.style.opacity},{opacity:done?0:.28}],duration)
 g.motion.onfinish=finish
}
window.addEventListener('pointerup',endEdge)
window.addEventListener('pointercancel',endEdge)
window.addEventListener('blur',cancelEdge)
app.addEventListener('click',e=>{
 if(blockDragClick&&e.detail){
  blockDragClick=false
  e.preventDefault();e.stopPropagation()
 }
},true)
function selectDay(day,drag=0){
 if(!validDate(day)||day<'1901-01-01'||day>'9998-12-31')return
 const before=selected,step=Math.sign(daysApart(monday(selected),monday(day)))
 selected=day
 const old=$('.weekview')
 if(!old)return
 const prevX=$('.lit',old)?.getBoundingClientRect().left
 old.outerHTML=calendar()
 const track=$('.track')
 if(step){
  const n=track.clientWidth*step+drag
  animate(track,[{transform:`translate3d(calc(-100% + ${n}px),0,0)`},{transform:'translate3d(-100%,0,0)'}],365)
 }else if(before!==selected){
  const now=$('.lit')
  animate($('.selection',now),[{transform:`translateX(${prevX-now.getBoundingClientRect().left}px)`,opacity:.65},{transform:'translateX(0)',opacity:1}],265)
 }
 if(before.slice(0,7)!==selected.slice(0,7))animate($('.month'),[{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}])
 animate($('.agenda'),[{opacity:.25,transform:'translateY(5px)'},{opacity:1,transform:'none'}],285)
}
let gesture=null,ignoreTap=0
app.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||!e.target.closest('.viewport'))return
 ignoreTap=0
 gesture={x:e.clientX,y:e.clientY,id:e.pointerId,track:$('.track'),t:performance.now(),dx:0,captured:false}
})
window.addEventListener('pointermove',e=>{
 const g=gesture
 if(!g||e.pointerId!==g.id)return
 const x=e.clientX-g.x,y=e.clientY-g.y
 if(!g.captured){
  if(Math.abs(y)>8&&Math.abs(y)>Math.abs(x)){gesture=null;return}
  if(Math.abs(x)<8)return
  g.captured=true
  g.track.setPointerCapture?.(g.id)
 }
 const w=g.track.clientWidth
 g.dx=Math.max(-w,Math.min(x,w))
 if(!preferLess.matches)g.track.style.transform=`translate3d(calc(-100% + ${g.dx}px),0,0)`
})
function endDrag(e){
 const g=gesture
 if(!g||g.id!==e.pointerId)return
 gesture=null
 if(!g.captured)return
 ignoreTap=performance.now()+240
 const move=Math.abs(g.dx),target=shiftDay(selected,g.dx<0?7:-7)
 if(e.type==='pointerup'&&(move>g.track.clientWidth*.19||move>28&&performance.now()-g.t<290)&&validDate(target)&&target>='1901-01-01'&&target<='9998-12-31')selectDay(target,g.dx)
 else{
  const start=g.track.style.transform
  g.track.style.transform=''
  if(start)animate(g.track,[{transform:start},{transform:'translate3d(-100%,0,0)'}])
 }
}
window.addEventListener('pointercancel',endDrag)
window.addEventListener('pointerup',endDrag)
function rollover(){
 const day=today()
 if(currentDay===day)return false
 if(selected===currentDay)selected=day
 currentDay=day
 return true
}
setInterval(()=>{if(state&&!document.hidden&&rollover()){render();updateDaily()}},30000)

function changes(message,undo=false,reset=false){
 closeSheet();render(reset);persist()
 if(message)notify(message,undo||null)
}
function sheet(type,title,body,saveTitle='',back='',narrow=false){
 cancelPlaceDrag()
 cancelEdge()
 crop=null
 if(layer.hidden)focusBefore=document.activeElement
 const previous=modal
 if(exitAnim){exitAnim.cancel();exitAnim=null}
 toast.hidden=true;undoAction=null
 modal=type
 layer.hidden=false
 app.inert=true
 document.body.classList.add('present')
 layer.innerHTML=`<div class="shade" data-act="dismiss"></div>
 <section class="sheet ${narrow?'short':''}" role="dialog" aria-modal="true" aria-labelledby="modalHeading">
 <div class="handle"></div><header>${back?icon(back,'ChevronLeft','Back'):icon('close','X','Close')}<h2 id="modalHeading">${esc(title)}</h2>${saveTitle?action('submit',saveTitle,'done'):''}</header>
 <form id="form" autocomplete="off" novalidate><div class="fields">${body}</div>${saveTitle?`<button class="primary" type="submit">${esc(saveTitle)}</button>`:''}</form></section>`
 $('#form').onsubmit=e=>{e.preventDefault();submit()}
 if(previous&&previous!==type){
  const direction=back?1:-1
  $('.sheet').style.animation='none'
  $('.shade').style.animation='none'
  animate($('.sheet'),[{opacity:.64,transform:`translate3d(${direction*28}px,0,0)`},{opacity:1,transform:'none'}],275)
 }
 $('.sheet header button').focus({preventScroll:true})
}
function closeSheet(){
 if(layer.hidden)return
 if(exitAnim){exitAnim.cancel();exitAnim=null}
 cancelPlaceDrag()
 pull=null;crop=null
 layer.hidden=true;layer.innerHTML='';app.inert=false
 document.body.classList.remove('present');modal='';draft=null;confirmAction=null
 if(stale)queueMicrotask(syncWindow)
 if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true})
}
// A pull on a sheet header dismisses read-only sheets. Forms close explicitly.
let pull,exitAnim
function dismissSheet(){
 if(layer.hidden||exitAnim)return
 const panel=$('.sheet')
 if(!panel||preferLess.matches)return closeSheet()
 const end=wide.matches?'translateY(12px) scale(.97)':'translateY(104%)'
 exitAnim=animate(panel,[{transform:getComputedStyle(panel).transform,opacity:1},{transform:end,opacity:wide.matches?0:.85}],220,'cubic-bezier(.45,0,.7,.5)')
 animate($('.shade'),[{opacity:1},{opacity:0}],220,'ease-in')
 if(!exitAnim)return closeSheet()
 exitAnim.onfinish=()=>{exitAnim=null;if(panel.isConnected)closeSheet()}
}
const hasEdits=()=>['place','idea','ai','category','dropcategory','gift','person','buy','rates','plan','filters','searchfilters','duplicate','move'].includes(modal)
layer.addEventListener('pointerdown',e=>{
 if(hasEdits()||wide.matches||!e.isPrimary||e.button!==0||e.target.closest('button')||!e.target.closest('.handle,header'))return
 pull={id:e.pointerId,from:e.clientY,panel:$('.sheet'),t:performance.now(),dy:0}
 pull.panel.setPointerCapture?.(pull.id)
})
layer.addEventListener('pointermove',e=>{
 if(!pull||pull.id!==e.pointerId)return
 pull.dy=Math.max(e.clientY-pull.from,0)
 if(!preferLess.matches)pull.panel.style.transform=`translate3d(0,${pull.dy}px,0)`
})
function endPull(e){
 if(!pull||pull.id!==e.pointerId)return
 const {t,dy,panel}=pull;pull=null
 if(e.type==='pointerup'&&(dy>95||dy>36&&performance.now()-t<280))return dismissSheet()
 panel.style.transform=''
 if(dy)animate(panel,[{transform:`translateY(${dy}px)`},{transform:'none'}])
}
layer.addEventListener('pointercancel',endPull)
layer.addEventListener('pointerup',endPull)


const row=(act,symbol,name,info='',id='',cl='')=>action(act,ic(symbol,21)+`<span>${esc(name)}${info?`<small>${esc(info)}</small>`:''}</span>`,'row '+cl,id)
const label=(s,html)=>`<label class="field"><span>${s}</span>${html}</label>`
const input=(name,value='',placeholder='',attrs='')=>`<input name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attrs}>`
const select=(name,entries,value,aria='')=>`<select name="${name}" aria-label="${esc(aria||name)}">${entries.map(o=>{const [key,label]=Array.isArray(o)?o:[o,o];return `<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`}).join('')}</select>`
const toggle=(name,title,yes,ico='')=>`<label class="toggle">${ico?ic(ico,20):''}<span>${title}</span><input type="checkbox" name="${name}" ${yes?'checked':''}></label>`
const personSelect=value=>select('person',state.people.map(p=>[p.id,p.name]),value,'Person')
const chooseCurrency=(name,value)=>select(name,currencies,value,'Currency')
const num=(name,n,ph='0.00')=>input(name,n,ph,'inputmode="decimal" maxlength="18"')
const dateField=(name,value,max='')=>input(name,value,'',`type="date" ${max?'max="'+max+'"':''}`)
const val=(name,b=$('#form'))=>b.querySelector('[name="'+name+'"]').value.trim()
const on=name=>$('#form [name="'+name+'"]').checked
function confirmIt(title,description,button,fn){
 confirmAction=fn
 sheet('confirm',title,`<p class="explain">${esc(description)}</p>${action('accept',esc(button),'danger')+action('close','Cancel','secondary')}`,'','',true)
}
function problem(msg,el){
 notify(msg)
 if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:'smooth'})}
 return false
}
function requireOK(ok,msg,name){
 if(!ok){problem(msg,typeof name==='string'?$('#form [name="'+name+'"]'):name);throw new Error('_form')}
}


function noteForAI(item,placeholder,expanded=false){
 const field=`<textarea name="aiNote" aria-label="Note for AI" rows="3" maxlength="10000" placeholder="${esc(placeholder)}">${esc(item?.aiNote||'')}</textarea>`
 const help='<small>Saved on this device and in backups. Use Share with AI to send a copy.</small>'
 if(expanded)return `<div class="field aiField">${label('Note for AI',field)}${help}</div>`
 return `<details class="fold aiField" ${item?.aiNote?'open':''}><summary>${ic('Sparkles',19)}Note for AI ${ic('ChevronDown',16)}</summary>${field}${help}</details>`
}
function setAiNote(item){
 const value=val('aiNote')
 if(value)item.aiNote=value
 else delete item.aiNote
}
function shareWithAI(){
 const back=modal==='categories'?'categories':'settings'
 if(back==='categories')categoryScroll=$('#form').scrollTop
 sheet('ai','Share with AI',`
 <p class="hint">Review the text below before sharing it with ChatGPT or Claude. Only this preview will be shared.</p>
 <div class="pair">${label('Person',select('aiPerson',[['','Everyone'],...state.people.map(p=>[p.id,p.name])],'','Person'))}
 ${label('Category',select('aiCategory',[['','All categories'],...categoryNames()],'','Category'))}</div>
 <div class="group">${toggle('includeList','Include open wishes',false,'Gift')}${state.places?.length?toggle('includePlaces','Include all travel plans',false,'MapFold'):''}${toggle('includeNames','Include profile names',false,'UsersRound')}</div>
 ${label('Your question (optional)','<textarea name="aiQuestion" rows="2" maxlength="2000" placeholder="What should I prioritize and why?"></textarea>')}
 <div class="field"><span>Preview</span>
 <textarea readonly aria-label="Preview" id="aiPreview" rows="7"></textarea>
 <p class="hint" id="aiEmpty" hidden>Add a Note for AI to a category, profile or wish, or choose what to include above.</p></div>
 <div class="feature" id="aiActions"><div class="pair">
 ${action('copyai',ic('Copy',18)+'Copy','secondary')}
 ${navigator.share?action('shareai',ic('Upload',19)+'Share','primary'):action('saveai',ic('Download',18)+'Save .txt','primary')}
 </div>${navigator.share?action('saveai',ic('Download',18)+'Save as text file','text'):''}</div>
 <p class="hint">Notes include their category or wish title. ${state.places?.length?'Travel is a separate list. When selected, it includes all destinations, ideas and their AI notes regardless of the filters above. ':''}Photos, addresses, dates, links and regular notes stay out of the preview. Check any personal details you typed.</p>`,'',back)
 refreshBrief()
}
function refreshBrief(){
 const preview=$('#aiPreview')
 preview.value=aiBrief(state,{person:val('aiPerson'),category:val('aiCategory'),includeList:on('includeList'),includePlaces:!!$('[name=includePlaces]')&&on('includePlaces'),names:on('includeNames'),question:val('aiQuestion')})
 preview.scrollTop=0
 preview.hidden=$('#aiActions').hidden=!preview.value
 $('#aiEmpty').hidden=!!preview.value
}
async function sendBrief(mode){
 if(modal!=='ai'||!curtain.hidden||state.prefs.mask)return
 const preview=$('#aiPreview'),text=preview.value
 if(!text)return
 if(mode==='saveai')return download('txt',text)
 if(mode==='shareai'&&navigator.share){
  try{await navigator.share({text});return}
  catch(e){
   if(e.name!=='AbortError'&&preview.isConnected)notify('Could not share. Try Copy or Save as text file.')
   return
  }
 }
 if(mode==='shareai')return download('txt',text)
 try{
  await navigator.clipboard.writeText(text)
  if(preview.isConnected)notify('Copied. Paste into ChatGPT or Claude.')
 }catch{
  if(!preview.isConnected||!curtain.hidden)return
  preview.focus()
  preview.select()
  notify('Select Copy, or save the text file.')
 }
}

function uploadBox(trip=modal==='place'||modal==='idea'){
 const x=draft.photo
 const picker='<input hidden type="file" id="photoFile" accept="image/*">'
 if(trip&&!x)return `<div class="upload tripUpload">${action('upload',ic('Camera',20)+'Add photo','text addPhoto')}${picker}</div>`
 return `<div class="upload ${trip?'tripUpload':'round'}"><button type="button" class="uploadbtn" data-act="upload" aria-label="Choose photo">${x?`<img src="${img(x)}" alt="">`:ic('Camera',28)}<i>${ic('Camera',15)}</i></button><div>${action('upload',x?'Change photo':'Upload photo','text')}${x?action('removephoto','Remove','text negative'):''}</div>${picker}</div>`
}
let reading=false,crop=null
async function readPhoto(file){
 if(!file||!draft||!['person','place','idea'].includes(modal)||reading)return
 const ref=draft,src=URL.createObjectURL(file),box=$('.upload'),trip=modal!=='person'
 reading=true
 try{
  const photo=new Image()
  photo.src=src;await photo.decode()
  const w=photo.naturalWidth,h=photo.naturalHeight,ratio=trip?1.5:1,s=Math.min(w,h*ratio)
  if(!s)throw Error()
  const c=document.createElement('canvas')
  c.width=Math.floor(Math.min(trip?960:560,s));c.height=Math.max(1,Math.round(c.width/ratio))
  const ctx=c.getContext('2d')
  if(ref!==draft||!box.isConnected)return
  box.innerHTML=`<div class="framing"><div class="preview circle"></div>
  <div class="framingtools"><span>Drag to position</span><input aria-label="Zoom" type="range" min="1" max="4" step="0.025" value="1">
  <div>${action('cancelcrop','Cancel','text')}${action('applycrop','Use photo','text')}</div></div></div>`
  $('.preview',box).append(c)
  let cx=w/2,cy=h/2,last=null
  const zoom=$('input',box)
  function paint(){
   const size=s/Number(zoom.value),height=size/ratio
   cx=Math.min(w-size/2,Math.max(size/2,cx));cy=Math.min(h-height/2,Math.max(height/2,cy))
   ctx.fillStyle='#24282e';ctx.fillRect(0,0,c.width,c.height)
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(photo,cx-size/2,cy-height/2,size,height,0,0,c.width,c.height)
  }
  c.onpointerdown=e=>{last=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)}
  c.onpointermove=e=>{
   if(!last||!c.hasPointerCapture(e.pointerId))return
   const scale=s/Number(zoom.value)/c.clientWidth
   cx-=(e.clientX-last[0])*scale;cy-=(e.clientY-last[1])*scale
   last=[e.clientX,e.clientY];paint()
  }
  c.onlostpointercapture=()=>{last=null};zoom.oninput=paint
  paint();crop=()=>{ref.photo=c.toDataURL('image/jpeg',trip ? .81 : .86)}
  box.scrollIntoView({block:'nearest'})
 }catch{
  if(box.isConnected){box.outerHTML=uploadBox();notify('Choose a photo your browser can open, such as a JPEG.')}
 }
 finally{reading=false;URL.revokeObjectURL(src)}
}
function monthDay(s,key){
 const [mm,dd]=(s||'-').split('-')
 const months=Array.from({length:12},(_,i)=>[pad(i+1),new Date(2000,i,1).toLocaleString('en',{month:'short'})])
 return `<div class="pair">${select(key+'Month',[['','Month'],...months],mm,'Month')+select(key+'Day',[['','Day'],...Array.from({length:31},(_,i)=>pad(i+1))],dd,'Day')}</div>`
}
function getDay(key,el,optional=false){
 const m=val(key+'Month',el),d=val(key+'Day',el)
 if(optional&&!m&&!d)return ''
 requireOK(m&&d&&validDate('2000-'+m+'-'+d),'Choose a valid month and day.',el.querySelector('select'))
 return m+'-'+d
}
function eventFields(e={}){
 return `<div class="entry"><div class="inline">${input('eventName',e.name,'Occasion','maxlength="100" aria-label="Occasion name"')}${icon('removeentry','X','Remove date')}</div>${monthDay(e.day,'event')}</div>`
}
function editPerson(id){
 const p=draft=id?clone(findP(id)):person(state.people.length%6)
 const stack=state.people.filter(x=>x.id!=='me')
 sheet('person',id?'Edit profile':'New person',`
 ${uploadBox()}
 ${label('Name',input('name',p.name,'Name','maxlength="75"'))}
 <div class="feature"><h3>Card color</h3>${state.prefs.gradients?'':'<p class="hint">Card gradients are off in Settings. Your color will be saved.</p>'}<div class="choices">${scenes.map((n,i)=>`<label class="choice" style="${theme(i,true)}"><input type="radio" name="scene" value="${i}" ${i===p.scene?'checked':''}><span>${n}</span>${ic('Check',16)}</label>`).join('')}</div></div>
 ${label('Date of birth',dateField('birth',p.birth,today()))}
 <div class="field"><span>Name day</span>${monthDay(p.nameday,'name')}</div>
 <div class="group">${toggle('mom','Mother’s Day',p.mom,'Heart')+toggle('dad','Father’s Day',p.dad,'Heart')}</div>
 <div class="feature"><h3>Other important dates</h3><div id="events">${p.events.map(eventFields).join('')}</div>${action('addevent',ic('Plus',19)+'Add date','text')}</div>
 ${noteForAI(p,'Interests, preferences or things to avoid')}
 ${id&&id!=='me'&&stack.length>1?label('Position after my card',select('position',stack.map((x,i)=>[x.id,String(i+1)]),id)):''}
 ${id&&id!=='me'?action('deleteperson',ic('Trash2',18)+'Remove person','text negative',id):''}
 `,'Save')
}
function savePerson(){
 const name=val('name'),birth=val('birth')
 requireOK(name,'Enter a name.','name')
 requireOK(!birth||validDate(birth)&&birth<=today(),'Check the date of birth.','birth')
 const events=$$('#events .entry').map(el=>{
  const name=val('eventName',el)
  requireOK(name,'Give this date a name.',el.querySelector('input'))
  return {name,day:getDay('event',el)}
 })
 const p={...draft,name,birth,nameday:getDay('name',$('#form'),true),scene:Number($('[name=scene]:checked').value),events,mom:on('mom'),dad:on('dad'),sample:false}
 setAiNote(p)
 const i=state.people.findIndex(o=>o.id===p.id)
 if(i===-1)state.people.push(p)
 else{
  const dest=$('[name=position]')?state.people.findIndex(x=>x.id===val('position')):i
  state.people.splice(i,1);state.people.splice(dest,0,p)
 }
 changes(i===-1?'Person added':'Profile saved')
 if(i===-1)requestAnimationFrame(()=>$('.person:last-child')?.scrollIntoView({block:'nearest'}))
}
function linkFields(link={}){
 return `<div class="entry"><div class="inline">${input('url',link.url,'Paste a link','inputmode="url" aria-label="Website" autocapitalize="off" spellcheck="false" maxlength="4000"')}${icon('removeentry','X','Remove link')}</div>${input('label',link.label,'Link name (optional)','maxlength="100" aria-label="Link name"')}</div>`
}
function linkEditor(g){
 return `<div class="feature"><h3>Links</h3><div id="links">${(g.links.length?g.links:[{}]).map(linkFields).join('')}</div>${action('addlink',ic('Plus',18)+'Add link','text')}</div>`
}
function readLinks(){
 const links=[]
 for(const el of $$('#links .entry')){
  const raw=val('url',el),label=val('label',el)
  if(!raw&&!label)continue
  const url=urlOf(raw)
  requireOK(url,'Use a complete website address.',el.querySelector('input'))
  links.push({url,label})
 }
 return links
}

// Travel has a single ordered list on this device. Wishes stay on profiles.
const findPlace=id=>state.places?.find(d=>d.id===id)
const ideasIcons={go:'MapPin',do:'Compass',try:'Utensils'}
const ideaHints={go:'Market, viewpoint or café',do:'Boat ride or cooking class',try:'Local dish or something new'}
let travel,placeDrag
function openPlaces(){
 travel={active:'',q:'',scroll:0,listScroll:0,hideDone:false}
 showPlaces()
}
function showPlaces(){
 const populated=state.places?.length
 sheet('places','Travel','<div id="destinations"></div>')
 if(populated){
  $('.sheet header').insertAdjacentHTML('beforeend',icon('newplace','Plus','Add destination','','addDestination',23))
  $('#form').insertAdjacentHTML('beforebegin',`<div class="travelTools">
  <div class="searchbar">${ic('Search',19)}${input('placeSearch',travel.q,'Search places & ideas','id="placeQuery" type="search" aria-label="Search places"')}</div>
  ${action('reorder',ic('ArrowRightLeft',17)+'Reorder','sortTrips')}
  ${action('clearplaces','Clear','text clearTrips')}</div>`)
 }
 renderPlaces()
 $('#form').scrollTop=travel.listScroll
}
function travelIntro(){
 return `<section class="travelIntro">
 <div class="flightArt" aria-hidden="true">
 <svg viewBox="0 0 310 160" fill="none" stroke="currentColor">
 <g opacity=".32"><circle cx="155" cy="85" r="67"/><ellipse cx="155" cy="85" rx="35" ry="67"/>
 <path d="M88 85h134M155 18v134M99 48Q155 73 211 48M99 122Q155 97 211 122"/></g>
 <path class="flightTrail" d="M26 112C46 68 113 39 166 75S236 118 282 44" stroke-width="1.7" stroke-dasharray="4 6" stroke-linecap="round"/>
 <circle cx="26" cy="112" r="4" fill="currentColor"/><circle cx="26" cy="112" r="10" opacity=".35"/>
 </svg>${ic('Plane',35)}</div>
 <h2>Where to next?</h2>
 <p>Save a destination and collect places to go, things to do and food to try.</p>
 ${action('newplace',ic('Plus',21)+'Add destination','primary')}
 </section>`
}
function placeTint(d){
 const seed=[...d.id].reduce((n,s)=>n+s.charCodeAt(0),0)
 return theme([5,2,0,3,4][seed%5])
}
function progressBar(d){
 const done=d.ideas.filter(i=>i.done).length,total=d.ideas.length
 if(!total)return ''
 return `<span class="placeCount"><progress max="${total}" value="${done}" aria-label="Ideas completed"></progress>${done===total?ic('CircleCheck',15)+'All done':done+' of '+total+' done'}</span>`
}
function ideaProgress(d){
 if(!d.ideas.length)return ''
 const filter=travel.hideDone||d.ideas.some(i=>i.done)
 return progressBar(d)+(filter?action('toggledone',travel.hideDone?'Show all':'Hide done','text'):'')
}
function placeCard({place:d,match}){
 const pic=d.photo?`<img src="${img(d.photo)}" alt="" loading="lazy">`:''
 const area=d.location?`<small>${ic('MapPin',14)}${esc(d.location)}</small>`:''
 const found=match?`<span class="ideaMatch">${ic(ideasIcons[match.kind],15)}${esc(match.title)}</span>`:progressBar(d)
 return `<article class="placeCard ${pic?'withPhoto':''}" style="${placeTint(d)}">
 ${action('openplace',pic+`<span class="placeLabel">${area}<b>${esc(d.title)}</b>${found}</span>`,'placeMain',d.id,'Open '+d.title)}
 <a class="placeMap" href="${esc(travelMap(d,d))}" aria-label="Open ${esc(d.title)} in Google Maps" title="Google Maps" target="_blank" rel="noopener noreferrer">${ic('Navigate',19)}</a></article>`
}
function renderPlaces(){
 const dest=$('#destinations')
 if(!state.places?.length){dest.innerHTML=travelIntro();return}
 $('.sortTrips').hidden=!!travel.q||state.places.length<2
 $('.clearTrips').hidden=!travel.q
 const list=searchPlaces(state,travel.q)
 dest.innerHTML=list.length?list.map(placeCard).join(''):'<p class="hint noPlaces">No matching destinations or ideas</p>'
}
function openPlace(id,fromSearch=false){
 const d=findPlace(id)
 const q=fromSearch?query:travel.q
 if(fromSearch)travel={q:'',listScroll:0,search:true}
 else travel.listScroll=$('#form').scrollTop
 travel.active=id
 travel.scroll=0
 travel.hideDone=false
 const match=q&&searchPlaces({places:[d]},q)[0]?.match
 destinationSheet(match?.id)
}
function orderRow(d){
 const thumb=d.photo?`<img src="${img(d.photo)}" alt="" loading="lazy">`:ic('MapPin',19)
 return `<div class="orderRow" data-place="${esc(d.id)}">
 <span class="grip" aria-hidden="true">${ic('Menu',20)}</span>
 <span class="orderThumb" style="${placeTint(d)}">${thumb}</span>
 <div class="orderName"><b>${esc(d.title)}</b>${d.location?`<small>${esc(d.location)}</small>`:''}</div>
 ${icon('placeup','ArrowUp','Move '+d.title+' up',d.id,'',19)}
 ${icon('placedown','ArrowDown','Move '+d.title+' down',d.id,'',19)}</div>`
}
function togglePlaceOrder(){
 if(placeDrag)return
 if(modal==='placeorder'){
  showPlaces()
  if(travel.moved)$(`[data-act="openplace"][data-id="${travel.moved}"]`)?.scrollIntoView({block:'nearest'})
  return
 }
 travel.listScroll=$('#form').scrollTop
 travel.moved=''
 const top=$('#form').getBoundingClientRect().top
 const first=$$('.placeMain').find(b=>b.getBoundingClientRect().bottom>top)?.dataset.id
 sheet('placeorder','Reorder',`<div id="placeOrder">${state.places.map(orderRow).join('')}</div>
 <span class="srOnly" id="placePosition" role="status"></span>`)
 $('.sheet header').insertAdjacentHTML('beforeend',action('reorder','Done','done'))
 $('#form').insertAdjacentHTML('beforebegin','<p class="orderHint">Drag the handle or tap the arrows.</p>')
 const list=$('#placeOrder')
 updateOrderButtons(list)
 if(first)$('#form').scrollTop=$(`[data-place="${first}"]`,list).offsetTop
 list.onpointerdown=startPlaceDrag
 list.onpointermove=e=>{if(placeDrag?.pointer===e.pointerId)placeDrag.y=e.clientY}
 list.onpointerup=e=>{
  const g=placeDrag
  if(g?.pointer!==e.pointerId)return
  g.y=e.clientY
  paintPlaceDrag(g)
  const before=orderPositions(list)
  cancelPlaceDrag()
  movePlace(g.row.dataset.place,g.to,before)
 }
 list.onpointercancel=list.onlostpointercapture=e=>{if(e.pointerId===placeDrag?.pointer)cancelPlaceDrag()}
}
function updateOrderButtons(list){
 const rows=[...list.children]
 rows.forEach((row,i)=>{
  $('[data-act=placeup]',row).disabled=i===0
  $('[data-act=placedown]',row).disabled=i===rows.length-1
 })
}
const orderPositions=list=>new Map([...list.children].map(r=>[r,r.getBoundingClientRect().top]))
function stepPlace(id,action){
 if(placeDrag)return
 const from=state.places.findIndex(d=>d.id===id)
 movePlace(id,from+(action==='placeup'?-1:1),orderPositions($('#placeOrder')),action)
}
function movePlace(id,to,positions,focus){
 const list=$('#placeOrder'),next=reorderPlaces(state.places,id,to)
 if(next===state.places)return
 const row=$(`[data-place="${id}"]`,list)
 // Land the row on release, before the device finishes writing photos.
 row.remove()
 list.insertBefore(row,list.children[to]||null)
 updateOrderButtons(list)
 if(focus){
  const b=$(`[data-act="${focus}"]`,row)
  const target=b.disabled?$('button:enabled',row):b
  target.focus({preventScroll:true})
  row.scrollIntoView({block:'nearest'})
 }
 for(const [el,top] of positions){
  const dy=top-el.getBoundingClientRect().top
  if(dy)animate(el,[{transform:`translateY(${dy}px)`},{transform:'none'}],230)
 }
 commitPlaces(next,()=>{
  travel.moved=id
  $('#placePosition').textContent=next[to].title+', '+(to+1)+' of '+next.length
 },()=>{
  list.innerHTML=state.places.map(orderRow).join('')
  updateOrderButtons(list)
 })
}
// Only the handle captures touches. The rest of the list stays scrollable on iOS.
function startPlaceDrag(e){
 const handle=e.target.closest('.grip')
 if(!handle||!e.isPrimary||e.button!==0||placeDrag||layer.hasAttribute('aria-busy'))return
 const list=e.currentTarget,rows=[...list.children],row=handle.closest('.orderRow')
 const form=$('#form'),from=rows.indexOf(row)
 const step=rows[1].offsetTop-rows[0].offsetTop
 handle.setPointerCapture(e.pointerId)
 const g=placeDrag={pointer:e.pointerId,form,rows,row,from,to:from,step,y:e.clientY,start:e.clientY,scroll:form.scrollTop}
 row.classList.add('lifting')
 const tick=()=>{
  if(placeDrag!==g)return
  if(!list.isConnected||!curtain.hidden)return cancelPlaceDrag()
  const bounds=form.getBoundingClientRect()
  const edge=g.y<bounds.top+48?g.y-bounds.top-48:Math.max(0,g.y-bounds.bottom+48)
  if(edge)form.scrollTop+=Math.max(-12,Math.min(12,edge*.22))
  paintPlaceDrag(g)
  g.frame=requestAnimationFrame(tick)
 }
 g.frame=requestAnimationFrame(tick)
}
function paintPlaceDrag(g){
 const y=g.y-g.start+g.form.scrollTop-g.scroll
 const dy=Math.max(-g.from*g.step,Math.min((g.rows.length-1-g.from)*g.step,y))
 g.row.style.transform=`translateY(${dy}px)`
 const to=g.from+Math.round(dy/g.step)
 if(to===g.to)return
 g.to=to
 g.rows.forEach((row,i)=>{
  if(i===g.from)return
  const n=i>g.from&&i<=to?-1:i<g.from&&i>=to?1:0
  row.style.transform=n?`translateY(${n*g.step}px)`:''
 })
}
function cancelPlaceDrag(){
 const g=placeDrag
 if(!g)return
 placeDrag=null
 cancelAnimationFrame(g.frame)
 g.row.classList.remove('lifting')
 for(const row of g.rows)row.style.transform=''
}

function travelLinks(item,d){
 const url=travelMap(item,d)
 const map=url?`<a class="mapLink" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(item.title)} in Google Maps">${ic('Navigate',15)}Google Maps</a>`:''
 const others=url?item.links.filter(l=>googleMapsUrl(l.url)!==url):item.links
 return map||others.length?`<div class="travelLinks">${map}${links({links:others})}</div>`:''
}
function travelPhoto(item){
 if(!item.photo)return ''
 return action('viewphoto',`<img src="${img(item.photo)}" alt="" loading="lazy">`,'tripPhoto',item.id,'View photo of '+item.title)
}
function viewPhoto(id){
 const d=findPlace(travel.active)
 const item=d.id===id?d:d.ideas.find(i=>i.id===id)
 if(!item?.photo)return
 travel.scroll=$('#form').scrollTop
 sheet('viewphoto','Photo',`<img class="tripFull" src="${img(item.photo)}" alt="${esc(item.title)}"><h3>${esc(item.title)}</h3>`,'','backdestination')
}
function travelIdea(i,d){
 const note=i.note?`<p class="note">${esc(i.note)}</p>`:''
 const place=i.location?`<small>${esc(i.location)}</small>`:''
 return `<article class="travelIdea ${i.done?'checked':''}" data-idea="${i.id}">
 ${icon('checkidea',i.done?'CircleCheck':'Circle',(i.done?'Reopen ':'Complete ')+i.title,i.id,'ideaCheck',22)}
 <div><div class="ideaTitle">${travelPhoto(i)}${action('editidea',`<span><b>${esc(i.title)}</b>${place}</span>`+ic('Pencil',16),'ideaName',i.id,'Edit '+i.title)}</div>
 ${note}${travelLinks(i,d)}</div></article>`
}
function destinationSheet(focusId=''){
 const d=findPlace(travel.active)
 if(!d)return showPlaces()
 const groups=Object.entries(ideaTypes).map(([kind,title])=>{
  const items=d.ideas.filter(i=>i.kind===kind)
  return `<section class="ideaGroup ${kind}">
  ${action('newidea',ic(ideasIcons[kind],20)+`<span>${title}</span>`+ic('Plus',20),'ideaHeader',kind,'Add to '+title)}
  ${items.map(i=>travelIdea(i,d)).join('')}</section>`
 }).join('')
 sheet('destination','Destination',`<section class="destinationHead" style="${placeTint(d)}">
 ${travelPhoto(d)}
 <div class="travelHeading"><div><h2>${esc(d.title)}</h2>${d.location?`<p>${esc(d.location)}</p>`:''}</div>${icon('editplace','Pencil','Edit destination',d.id,'',19)}</div>
 ${d.note?`<p class="note">${esc(d.note)}</p>`:''}
 ${travelLinks(d,d)}</section>
 <div id="tripProgress">${ideaProgress(d)}</div><div class="ideaGroups ${travel.hideDone?'hideDone':''}">${groups}</div>`,'',travel.search?'returnsearch':'placeslist')
 $('#form').scrollTop=travel.scroll
 if(focusId){
  const item=$('[data-idea="'+focusId+'"]',layer)
  item?.scrollIntoView({block:'nearest'})
  animate(item,[{backgroundColor:'#a9caff21'},{backgroundColor:'transparent'}],550)
 }
}
function editTravel(isIdea,id='',kind='go'){
 const d=findPlace(travel.active)
 if(modal==='places')travel.listScroll=$('#form').scrollTop
 if(modal==='destination')travel.scroll=$('#form').scrollTop
 const item=draft=isIdea?(id?clone(d.ideas.find(i=>i.id===id)):idea(kind)):(id?clone(d):destination())
 const types=`<div class="ideaPicker" role="radiogroup" aria-label="Idea type">${Object.keys(ideaTypes).map(k=>
  `<label class="${k}"><input type="radio" name="ideaKind" value="${k}" ${k===item.kind?'checked':''}><span>${ic(ideasIcons[k],17)}${k[0].toUpperCase()+k.slice(1)}</span></label>`).join('')}</div>`
 const title=isIdea?(id?'Edit idea':'New idea'):(id?'Edit destination':'New destination')
 sheet(isIdea?'idea':'place',title,`
 ${isIdea?`<div class="tripContext">${ic('MapPin',17)}${esc(d.title)}</div>`:''}
 ${isIdea?types:''}
 ${label(isIdea?'Idea':'Destination',input('title',item.title,isIdea?ideaHints[item.kind]:'Country, city, island or region','maxlength="150"'))}
 ${uploadBox(true)}
 ${label(isIdea?'Address or area (optional)':'Country or area (optional)',input('location',item.location,isIdea?'Street, neighborhood or venue':'Add context for Google Maps','maxlength="250"'))}
 ${label('Google Maps link (optional)',input('mapUrl',item.mapUrl,'Paste a Google Maps link','inputmode="url" autocapitalize="off" spellcheck="false"'))}
 ${label('Note',`<textarea name="note" rows="3" maxlength="10000" placeholder="${isIdea?'Tips, hours or what to order':'Things to remember'}">${esc(item.note)}</textarea>`)}
 ${linkEditor(item)}
 ${noteForAI(item,isIdea?'What should AI know about this idea?':'Travel style, interests or budget')}
 ${id?`<small>Added ${dayLabel(item.added,true)}</small>`+action('removetravel',ic('Trash2',18)+(isIdea?'Delete idea':'Delete destination'),'text negative',id):''}
 `,'Save',isIdea||id?'backdestination':'placeslist')
}
function saveTravel(){
 const title=val('title')
 requireOK(title,modal==='idea'?'Enter an idea.':'Enter a destination.','title')
 const raw=val('mapUrl'),pin=googleMapsUrl(raw)
 requireOK(!raw||pin,'In Google Maps, tap Share → Copy link.','mapUrl')
 const item={...draft,title,location:val('location'),note:val('note'),links:readLinks()}
 if(pin)item.mapUrl=pin
 else delete item.mapUrl
 if(!item.photo)delete item.photo
 setAiNote(item)
 if(modal==='idea'){
  item.kind=$('[name=ideaKind]:checked').value
  const d=findPlace(travel.active)
  const ideas=d.ideas.slice()
  const index=d.ideas.findIndex(i=>i.id===item.id)
  if(index<0)ideas.unshift(item)
  else ideas[index]=item
  return writePlace({...d,ideas},()=>destinationSheet(item.id))
 }
 const fresh=!findPlace(item.id)
 writePlace(item,()=>{
  travel.active=item.id
  if(fresh){travel.q='';travel.listScroll=0;travel.hideDone=false}
  travel.scroll=0
  destinationSheet()
 })
}
function writePlace(place,after,remove=false){
 const places=(state.places||[]).slice()
 const index=places.findIndex(d=>d.id===place.id)
 if(remove&&index<0)return
 if(remove)places.splice(index,1)
 else if(index<0)places.unshift(place)
 else places[index]=place
 return commitPlaces(places,after)
}
async function commitPlaces(places,after,rollback){
 if(layer.hasAttribute('aria-busy'))return
 const before=state
 layer.setAttribute('aria-busy','true')
 const form=$('#form')
 try{
  state={...state,places}
  await save()
 }catch(err){
  if(err.message!=='Newer changes')state=before
  if(form.isConnected)rollback?.()
  notify(err.message==='Newer changes'?'Places changed in another window. Please retry.':'Could not save this change on this device.')
  return
 }finally{layer.removeAttribute('aria-busy')}
 if(form.isConnected)after()
}
function checkIdea(id){
 const d=findPlace(travel.active)
 const ideas=d.ideas.map(i=>i.id===id?{...i,done:!i.done}:i)
 writePlace({...d,ideas},()=>{
  const i=ideas.find(i=>i.id===id),b=$('[data-idea="'+id+'"] .ideaCheck',layer)
  b.closest('article').classList.toggle('checked',i.done)
  $('#tripProgress').innerHTML=ideaProgress({...d,ideas})
  b.innerHTML=ic(i.done?'CircleCheck':'Circle',22)
  b.setAttribute('aria-label',b.title=(i.done?'Reopen ':'Complete ')+i.title)
  animate(b,[{transform:'scale(.82)'},{transform:'scale(1.1)'},{transform:'none'}],230)
 })
}
function removeTravel(){
 const isIdea=modal==='idea'
 const text=isIdea?'Delete this idea and its links?':'Delete this destination and all of its ideas and links?'
 sheet('droptravel',isIdea?'Delete idea':'Delete destination',`<h3>${esc(draft.title)}</h3><p class="explain">${text}</p>
 ${action(isIdea?'dropidea':'dropplace','Delete','danger')+action('backdestination','Cancel','secondary')}`,'','backdestination',true)
}
function dropTravel(isIdea){
 const d=findPlace(travel.active)
 if(isIdea)return writePlace({...d,ideas:d.ideas.filter(i=>i.id!==draft.id)},()=>destinationSheet())
 writePlace(d,()=>travel.search?search(false):showPlaces(),true)
}

function editGift(id,owner,when){
 const g=draft=id?clone(findG(id)):gift(owner||'me')
 if(!id)g.category=category||(categoryNames().includes('Other')?'Other':state.categories[0].name)
 if(when)g[when]=selected
 sheet('gift',id?'Edit wish':'New wish',`
 ${label('Wish',input('title',g.title,'What would you like?','maxlength="140"'))}
 <div class="pair">${label('For',personSelect(g.person))+label('Category',select('category',categoryNames(),g.category,'Category'))}</div>
 <div class="feature">
 ${label('Price',select('kind',Object.entries(prices),g.kind))}
 <div id="pricebox"><div class="amounts"><div>${num('low',g.low,'Amount')}</div><div id="maxprice">${num('high',g.high,'Maximum')}</div>${chooseCurrency('currency',g.currency)}</div><div id="equiv"></div></div>
 </div>
 ${toggle('star','Priority',g.star,'Star')}
 ${planFields(g,true)}
 ${linkEditor(g)}
 ${label('Note',`<textarea name="note" rows="3" maxlength="10000" placeholder="Why this one?">${esc(g.note)}</textarea>`)}
 ${noteForAI(g,'What should AI consider about this wish?')}
 <div class="pair">${label('Occasion',select('occasion',occasions,g.occasion))+label('Date added',dateField('added',g.added))}</div>
 ${id?action('deletegift',ic('Trash2',18)+'Delete wish','text negative',id):''}
 `,'Save')
 priceFields()
}
function priceFields(){
 if(modal!=='gift')return
 const kind=val('kind'),currency=val('currency'),low=amount(val('low')),high=amount(val('high'))
 $('#pricebox').hidden=!numeric(kind);$('#maxprice').hidden=kind!=='range'
 $('[name=low]').placeholder=kind==='range'?'Minimum':'Amount'
 const ok=Number.isFinite(low)&&(kind!=='range'||Number.isFinite(high))
 $('#equiv').innerHTML=currency==='EUR'?'':action('update',ic('RefreshCw',15)+(ok?price({kind,currency,low,high},state.prefs.rates).eur:'Update rates'),'text')
}
function saveGift(){
 const title=val('title'),kind=val('kind'),currency=val('currency'),added=val('added')
 requireOK(title,'Enter a wish.','title')
 const low=numeric(kind)?amount(val('low')):null,high=kind==='range'?amount(val('high')):null
 requireOK(!numeric(kind)||Number.isFinite(low),'Enter a valid amount.','low')
 requireOK(kind!=='range'||Number.isFinite(high)&&high>=low,'Check the maximum amount.','high')
 requireOK(validDate(added),'Enter a date.','added')
 const links=readLinks()
 const g={...draft,...readPlan(),title,person:val('person'),category:val('category'),kind,currency,low,high,added,star:on('star'),occasion:val('occasion'),note:val('note'),links,sample:false}
 setAiNote(g)
 if(!g.bought)g.paidCurrency=currency
 const idx=state.gifts.findIndex(x=>x.id===g.id)
 if(idx===-1){state.gifts.unshift(g);resetFilter();if(pid)pid=g.person}
 else state.gifts[idx]=g
 changes(idx===-1?'Wish added':'Wish saved',false,idx===-1)
}
function detail(id){
 const g=findG(id),p=findP(g.person)
 sheet('detail','Wish details',`<div class="summary" style="${theme(p.scene)}">${categoryBadge(g)}<div><span>${esc(p.name)} · ${esc(g.category)}</span><h2>${esc(g.title)}</h2>${money(g)}</div></div>
 ${links(g)}
 ${g.note?`<p class="note">${esc(g.note)}</p>`:''}
 <div class="facts"><div>Added<b>${dayLabel(g.added,true)}</b></div><div>Occasion<b>${esc(g.occasion)}</b></div>${g.bought?`<div>Bought<b>${dayLabel(g.bought,true)}</b></div><div>Original price<b>${esc(price(g,state.prefs.rates,false).label)}</b></div>`:''}</div>
 <div class="group">${row('plan','CalendarClock','Plan dates',planInfo(g),id)}</div>
 ${action('buy',ic('ShoppingBag',19)+(g.bought?'Purchase details':'Mark as bought'),'primary',id)}
 <div class="group">${row('editgift','Pencil','Edit wish','',id)+row('star','Star',g.star?'Remove priority':'Make priority','',id)+row('move','ArrowRightLeft','Move to someone else','',id)+row('duplicate','Copy','Duplicate','',id)+row('deletegift','Trash2','Delete wish','',id,'negative')}</div>`)
 draft=g
}
function transfer(id,copy){
 const g=draft=findG(id)
 sheet(copy?'duplicate':'move',copy?'Duplicate':'Move wish',`<h3>${esc(g.title)}</h3>${label('For',personSelect(g.person))}`,copy?'Copy':'Move')
}
function buy(id){
 const g=draft=findG(id)
 sheet('buy',g.bought?'Purchase':'Mark as bought',`<h3>${esc(g.title)}</h3>
 ${label('Purchased on',dateField('bought',g.bought||today(),today()))}
 <div class="field"><span>Actual price (optional)</span><div class="amounts">${num('paid',g.paid)+chooseCurrency('paidCurrency',g.paidCurrency)}</div></div>
 <p class="hint">Original price · ${esc(price(g,state.prefs.rates,false).label)}</p>
 ${g.bought?action('unbuy','Return to wishlist','text',id):''}`,'Save')
}
function filters(global=false){
 const current=global?globalFilter:filter
 sheet(global?'searchfilters':'filters','Filter & sort',`
 ${global?label('Category',select('category',[['','All categories'],...categoryNames()],current.cat,'Category')):''}
 ${label('Sort by',select('order',[['new','Newest first'],['old','Oldest first'],['low','Lowest price'],['high','Highest price'],['priority','Priority first']],current.order))}
 <div class="pair">${label('Min. EUR',num('min',current.min,'Any'))+label('Max. EUR',num('max',current.max,'Any'))}</div>
 <div class="pair">${label('Added from',dateField('from',current.from))+label('Added until',dateField('to',current.to))}</div>
 ${toggle('priority','Priority only',current.priority,'Star')}
 ${action('clear','Reset filters','text')}`,'Apply',global?'returnsearch':'')
}
function planButton(g){
 const plans=plansFor(g)
 const content=plans.length?plans.map(x=>{
  const date=dayLabel(x.date,Math.abs(daysApart(currentDay,x.date))>180)
  return `<span>${ic(planIcons[x.key],15)}${date}</span>`
 }).join(''):ic('CalendarClock',15)+'Plan dates'
 return action('plan',content,'planlink',g.id,'Plan dates for '+g.title+(plans.length?'. '+planInfo(g):''))
}
function planInfo(g){
 const plans=plansFor(g)
 return plans.length?plans.map(x=>planLabels[x.key]+' '+shortDay(x.date)).join(' · '):''
}
function planFields(g,compact=false){
 const keys=g.bought?['giveOn']:planKeys
 const items=keys.map(k=>`<div class="datecontrol"><label>${ic(planIcons[k],18)}<span>${planLabels[k]}</span>${dateField(k,g[k])}</label>${icon('unset','X','Clear '+planLabels[k].toLowerCase()+' date',k,'unset',16)}</div>`).join('')
 const group=`<div class="group planned">${items}</div><p class="hint">Plans appear under the calendar on the selected dates. Reminders stay in the app.</p>`
 if(compact)return `<details class="fold" ${plansFor(g).length?'open':''}><summary>${ic('CalendarClock',19)}Plan dates ${ic('ChevronDown',16)}</summary>${group}</details>`
 return group
}
function readPlan(){
 const plan={}
 for(const k of planKeys){
  if(!$('input[name="'+k+'"]',layer))continue
  const d=val(k)
  requireOK(!d||validDate(d),'Check the date.',k);plan[k]=d
 }
 return plan
}
function planSheet(id,when=''){
 const saved=findG(id),g=draft=clone(saved)
 if(when)g[when]=selected
 sheet('plan','Plan dates',`<div class="planheading">${categoryBadge(g)}<div><span>${esc(findP(g.person).name)}</span><h3>${esc(g.title)}</h3></div></div>
 ${planFields(g)}${when&&saved[when]&&saved[when]!==selected?`<p class="hint">Saving will move “${planLabels[when]}” from ${dayLabel(saved[when],true)} to ${dayLabel(selected,true)}.</p>`:''}`,'Save',when?'schedule':'')
}
function savePlan(){
 const g=findG(draft.id),prior=clone(g)
 Object.assign(g,readPlan(),{sample:false})
 changes('Plan saved',()=>{Object.assign(findG(prior.id),prior);changes('Plan restored')})
}
function markDone(g,k){
 const prior=clone(g)
 g[k]='';g.sample=false
 changes(k==='remindOn'?'Reviewed':'Given',()=>{Object.assign(findG(prior.id),prior);changes('Plan restored')})
}
let planType='remindOn'
function scheduleDay(){
 sheet('schedule',dayLabel(selected,true),`<div class="switches planswitch">${planKeys.map(k=>action('plantype',ic(planIcons[k],17)+planLabels[k],planType===k?'active':'',k)).join('')}</div>
 <div class="group">${row('schedulednew','Plus','New wish')}</div>
 <div class="searchbar">${ic('Search',18)}${input('pickplan','','Search existing wishes','type="search" aria-label="Find a wish"')}</div>
 <div id="picks"></div>`)
 showPicks()
}
function showPicks(){
 const list=selectGifts(state,{q:val('pickplan'),status:planType==='giveOn'?'all':'open'})
 $('#picks').innerHTML=list.length?`<div class="group">${list.map(g=>row('scheduleditem',categorySymbol(g.category),g.title,findP(g.person).name+(g.bought?' · Bought':'')+(g[planType]?' · '+shortDay(g[planType]):''),g.id)).join('')}</div>`:'<p class="hint">No matching wishes</p>'
}
let scope='all',globalFilter={...blank(),cat:''}
function search(focus=true){
 sheet('search',scope==='star'?'Priorities':scope==='bought'?'Bought':'Search',`<div class="searchtools"><div class="searchbar">${ic('Search',20)}${input('search',query,'People, gifts, places or links','type="search" aria-label="Search people and gifts"')}</div>${icon('searchfilters','SlidersHorizontal','Filter all wishes','',filtered(globalFilter)?'tinted':'',20)}</div><div id="results"></div>`)
 results()
 if(focus&&scope==='all')$('[name=search]').focus()
}
function results(){
 const q=fold(query)
 const people=scope==='all'&&!filtered(globalFilter)?state.people.filter(p=>fold(p.name).includes(q)):[]
 const list=selectGifts(state,{q,status:scope,...globalFilter})
 const places=scope==='all'&&!filtered(globalFilter)?searchPlaces(state,q):[]
 $('#results').innerHTML=`<div class="switches scopes">${[['all','All'],['star','Priority'],['bought','Bought']].map(([v,n])=>action('scope',n,scope===v?'active':'',v)).join('')}</div>
 ${people.length?`<div class="resultspeople">${people.map(p=>action('person',face(p)+`<span>${esc(p.name)}</span>`,'mini',p.id)).join('')}</div>`:''}
 <div class="group">${list.map(g=>row('detail',g.bought?'ShoppingBag':g.star?'Star':categorySymbol(g.category),g.title,findP(g.person).name+' · '+price(g,state.prefs.rates).label+(g.bought?' · Bought':''),g.id)).join('')}</div>
 ${places.length?`<section class="searchPlaces"><h3>Travel</h3><div class="group">${places.map(({place:d,match})=>row('searchplace','MapPin',d.title,match?.title||d.location,d.id)).join('')}</div></section>`:''}
 ${!list.length&&!people.length&&!places.length?'<p class="hint">No results</p>':''}`
}

let registration,checkingApp=false
function registerApp(){
 return navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
}
function installedVersion(worker){
 return new Promise((resolve,reject)=>{
  if(!worker)return reject(Error('No app worker'))
  const {port1,port2}=new MessageChannel()
  const timer=setTimeout(()=>finish(),25000)
  let sent=false
  function finish(version){
   clearTimeout(timer)
   worker.removeEventListener('statechange',check)
   port1.close()
   if(typeof version==='string'&&version)resolve(version)
   else reject(Error('Could not confirm app version'))
  }
  function check(){
   if(worker.state==='redundant')return finish()
   if(worker.state!=='activated'||sent)return
   sent=true
   port1.onmessage=e=>finish(e.data)
   worker.postMessage({type:'wishes:version'},[port2])
  }
  worker.addEventListener('statechange',check)
  check()
 })
}
async function updateApp(button){
 if(checkingApp)return
 if(!navigator.onLine)return notify('You’re offline. Connect to check for updates.')
 if(!('serviceWorker' in navigator))return notify('App updates require a secure connection in Safari or another supported browser.')
 if(storeType==='memory')return notify('Export a backup before updating. Device storage is unavailable.')
 const caption=$('small',button)
 checkingApp=true
 button.disabled=true
 button.setAttribute('aria-busy','true')
 caption.textContent='Checking for updates…'
 try{
  registration??=await registerApp()
  if(!registration.installing&&!registration.waiting)await registration.update()
  const worker=registration.installing||registration.waiting||registration.active
  const latest=await installedVersion(worker)
  if(latest===appVersion){
   caption.textContent='Version '+appVersion+' · Up to date'
   if(button.isConnected)notify('You’re up to date.')
   return
  }
  caption.textContent='Update ready · '+latest
  // Never interrupt a form opened while a download was running.
  if(!button.isConnected||modal!=='settings'||inFlight||!curtain.hidden||document.hidden){
   if(curtain.hidden)notify('Update ready. Reopen the app to finish.')
   return
  }
  location.reload()
 }catch{
  caption.textContent='Version '+appVersion+' · Try again'
  if(button.isConnected)notify('Update check failed. Your saved data is unchanged.')
 }finally{
  checkingApp=false
  button.removeAttribute('aria-busy')
  button.disabled=false
 }
}
let categoryOrigin='',categoryScroll=0,editIndex=-1
function openCategories(origin){
 categoryOrigin=origin
 categoryScroll=0
 categoryManager()
}
function categoryManager(focusIndex=-1){
 const reordering=modal==='categories'
 const list=state.categories
 sheet('categories','Categories',`
 <div class="group">${row('addcategory','CirclePlus','Add category','','','addCategory')+row('aipreview','Sparkles','Share with AI')}</div>
 <div class="group catList">${list.map(({name,icon:symbol,aiNote},i)=>`<div class="catItem">
 ${action('editcategory',ic(symbol,21)+'<span>'+esc(name)+(aiNote?'<small>Note for AI</small>':'')+'</span>'+ic('Pencil',15),'row',String(i),'Edit '+name)}
 ${['Up','Down'].map((direction,j)=>`<button type="button" class="icon" data-act="category${direction}" data-id="${i}" aria-label="Move ${esc(name)} ${direction.toLowerCase()}" ${i===(j?list.length-1:0)?'disabled':''}>${ic('Arrow'+direction,18)}</button>`).join('')}
 </div>`).join('')}</div>
 <p class="hint">Changes apply to everyone’s wishlist and bought items.</p>`,'',categoryOrigin)
 if(reordering){
  $('.sheet').style.animation='none'
  $('.shade').style.animation='none'
 }
 $('#form').scrollTop=categoryScroll
 if(focusIndex>=0){
  const button=$$('.catItem .row')[focusIndex]
  button?.scrollIntoView({block:'nearest'})
 }
}
function editCategory(index){
 if(modal==='categories')categoryScroll=$('#form').scrollTop
 editIndex=index
 const item=state.categories[index],symbol=item?.icon||'Gift'
 sheet('category',item?'Edit category':'New category',`
 ${label('Name',input('categoryName',item?.name,'Category name','aria-label="Category name" maxlength="40"'))}
 ${noteForAI(item,'Budget, preferences or what to look for in this category',true)}
 <div class="feature"><h3>Icon</h3><div class="catIcons" role="radiogroup" aria-label="Category icon">
 ${categoryIcons.map(k=>`<label><input type="radio" name="categoryIcon" value="${k}" aria-label="${k.replace(/([a-z])([A-Z])/g,'$1 $2')}" ${symbol===k?'checked':''}><span>${ic(k,22)}</span></label>`).join('')}
 </div></div>
 ${item&&state.categories.length>1?action('deletecategory',ic('Trash2',18)+'Remove category','text negative'):''}`,'Save','categories')
 if(!item)$('[name=categoryName]').focus({preventScroll:true})
}
function removeCategory(){
 const item=state.categories[editIndex]
 const others=categoryNames().filter(n=>n!==item.name)
 if(!others.length)return
 const used=state.gifts.some(g=>g.category===item.name)
 sheet('dropcategory','Remove category',`
 <p class="explain">Remove <strong>${esc(item.name)}</strong> for everyone?${item.aiNote?' Its note for AI will also be removed.':''}${used?' All its wishes and bought items will move with their details intact.':''}</p>
 ${used?label('Move items to',select('destination',[['','Choose a category'],...others],'','Move items to')):''}
 ${action('confirmcategory','Remove category','danger')}
 ${action('returncategory','Cancel','secondary')}`,'','returncategory')
}
function saveCategory(){
 const list=state.categories.slice()
 const from=list[editIndex]?.name
 const name=val('categoryName'),item={name,icon:$('[name=categoryIcon]:checked').value}
 setAiNote(item)
 if(from)list[editIndex]=item
 else list.push(item)
 const error=categoryProblem(list)
 requireOK(!error,error,'categoryName')
 commitCategories(list,from,name,from?editIndex:list.length-1)
}
function confirmCategory(){
 const list=state.categories.slice()
 const to=$('[name=destination]')?val('destination'):''
 if(!to&&$('[name=destination]'))return problem('Choose where to move the items.',$('[name=destination]'))
 const [removed]=list.splice(editIndex,1)
 commitCategories(list,removed.name,to)
}
function moveCategory(i,delta){
 const list=state.categories.slice(),j=i+delta
 if(!list[j])return
 categoryScroll=$('#form').scrollTop
 ;[list[i],list[j]]=[list[j],list[i]]
 commitCategories(list,'','',j)
}
async function commitCategories(list,from,to,focusIndex=-1){
 if(layer.hasAttribute('aria-busy'))return
 const before=state
 layer.setAttribute('aria-busy','true')
 try{
  state=changeCategories(state,list,from,to)
  await save()
  if(from&&category===from)category=to
  if(from&&globalFilter.cat===from)globalFilter.cat=to
  render()
  const bar=$('.categories'),active=$('.categories .current')
  if(bar&&active){
   const bounds=bar.getBoundingClientRect(),chip=active.getBoundingClientRect()
   if(chip.right>bounds.right||chip.left<bounds.left)bar.scrollLeft+=chip.left-bounds.left-16
  }
  if(['category','dropcategory','categories'].includes(modal))categoryManager(focusIndex)
 }catch(e){
  if(e.message!=='Newer changes')state=before
  render()
  notify(e.message==='Newer changes'?'List changed in another window. Try again.':'Could not save categories. Please try again.')
 }finally{layer.removeAttribute('aria-busy')}
}

function settings(){
 const s=state.prefs
 sheet('settings','Settings',`
 <div class="group">${row('managecategories','LayoutGrid','Edit categories')}
 ${row('aipreview','Sparkles','Share with AI')}
 ${row('rates','Euro','Exchange rates',s.updated?s.source+' · '+dayLabel(s.asOf,true):'EUR · USD · THB · AED')}
 ${toggle('gradients','Card gradients',s.gradients,'Palette')}
 ${toggle('onLeave','Hide when I leave',s.onLeave,'EyeOff')}</div>
 <div class="group">${row('updateapp','RefreshCw','Update app','Version '+appVersion)}</div>
 <div class="feature"><h3>Backup & restore</h3>
 <div class="group">${row('json','Database','Export JSON','Full backup with places, photos, settings and AI notes')+row('csv','FileSpreadsheet','Export CSV','Profiles, dates, wishes, places and AI notes without photos')+row('import','Import','Import JSON or CSV','Review before replacing your lists')}</div>
 </div>
 <div class="offline">${ic(offline?'CloudCheck':'CloudOff',21)}<div><b>${offline?'Ready offline':'Offline copy not ready'}</b><p>${storeType==='memory'?'Device storage unavailable. Export before closing.':'Saved in this browser on this device. Export a backup before switching devices or clearing data.'}</p></div></div>
 <p class="hint">On iPhone, open in Safari and choose Share → Add to Home Screen. Open the installed app online once.</p>`)
}
function rateSettings(){
 const s=state.prefs
 sheet('rates','Exchange rates',`<p class="ratebase">1 EUR</p><div class="group rates">${currencies.slice(1).map(c=>`<label class="inline"><b>${c}</b>${input(c,s.rates[c]??'','Enter rate','inputmode="decimal" maxlength="20"')}</label>`).join('')}</div>
 <p class="hint">${s.updated?esc(s.source)+' · '+dayLabel(s.asOf,true)+'<br>Last updated '+esc(new Date(s.updated).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})):'Update online or enter units per euro.'}</p>
 ${action('update',ic('RefreshCw',19)+(busy?'Updating…':'Update rates'),'secondary')}
 ${toggle('auto','Update daily on open',s.auto)}
 <p class="hint">Saving manual rates pauses daily updates. Your last saved rates remain available offline.</p>`,'Save','settings')
}
let revision=0,lastAttempt=0
async function updateRates(manual=false){
 if(busy){if(manual)notify('Updating rates…');return}
 if(!navigator.onLine){if(manual)notify('Offline. Your saved rates are unchanged.');return}
 busy=true;lastAttempt=Date.now()
 const rev=revision
 document.body.classList.add('updating')
 try{
  for(const [name,url] of [['Frankfurter','https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,THB,AED'],['Currency API','https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json'],['Currency API','https://latest.currency-api.pages.dev/v1/currencies/eur.min.json']]){
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),5500)
   let rates
   try{
    const res=await fetch(url,{credentials:'omit',cache:'no-store',signal:ac.signal})
    if(!res.ok)continue
    rates=parseRates(await res.json(),name)
   }catch{continue}finally{clearTimeout(timer)}
   if(rev!==revision)return
   if(!manual&&modal==='rates'&&currencies.slice(1).some(c=>val(c)!==String(state.prefs.rates[c]??'')))return
   if(state.prefs.asOf&&state.prefs.source!=='Manual'&&state.prefs.asOf>rates.asOf)continue
   const auto=modal==='rates'?on('auto'):state.prefs.auto
   Object.assign(state.prefs,rates,{auto})
   persist();render()
   if(modal==='rates'){
    busy=false;rateSettings()
   }else if(modal==='gift')priceFields()
   else if(modal==='detail')detail(draft.id)
   else if(modal==='search')results()
   if(manual)notify('Rates updated')
   return
  }
  if(manual)notify('Update failed. Saved rates kept. Enter rates in Settings.',null,5200)
 }finally{busy=false;document.body.classList.remove('updating')}
}
function updateDaily(){
 const p=state.prefs
 if(p.auto&&(!p.updated||ymd(new Date(p.updated))!==today())&&Date.now()-lastAttempt>60000)updateRates()
}
function saveRates(){
 const rates={}
 currencies.slice(1).forEach(c=>{
  const v=val(c)
  if(v){rates[c]=Number(v.replace(',','.'));requireOK(rateValid(rates[c]),'Use a positive rate.',c)}
 })
 const s=state.prefs
 const changed=currencies.slice(1).some(c=>s.rates[c]!==rates[c])
 if(changed){
  requireOK(Object.keys(rates).length,'Enter a rate.','USD')
  revision++
  Object.assign(s,{source:'Manual',updated:new Date().toISOString(),asOf:today(),rates,auto:false})
 }else s.auto=on('auto')
 changes(changed?'Manual rates saved':'Settings saved')
}
function download(ext,brief){
 const csv=ext==='csv',txt=ext==='txt'
 const data=txt?brief:csv?csvOut(state):JSON.stringify(state,null,2)
 const blob=new Blob([data],{type:txt?'text/plain;charset=utf-8':csv?'text/csv;charset=utf-8':'application/json'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=(txt?'Wishes-AI-':'Wishes-')+today()+'.'+ext
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function restore(file){
 if(!file)return
 try{
  const raw=await file.text(),next=readBackup(raw,state.prefs),csv=!raw.replace(/^\ufeff/,'').trim().startsWith('{')
  const description=`Replace the current list with ${next.people.length} profiles, ${next.gifts.length} gifts and ${next.places?.length||0} destinations? ${csv?'CSV keeps your settings and matching photos on this device.':'This backup includes saved photos and settings.'}`
  if(csv)keepPhotos(next,state)
  confirmIt('Restore backup',description,'Restore',async()=>{
   const before=state
   try{
    revision++;state=next;await save(true);navigate();notify('Backup restored',()=>{revision++;state=before;navigate();persist()})
   }catch{state=before;closeSheet();stale=true;syncWindow();notify('Unable to save. Your previous list was kept.')}
  })
 }catch(e){notify(e instanceof SyntaxError||e instanceof TypeError?'Could not read this backup.':e.message,null,4800)}
}
function submit(){
 try{
  requireOK(!reading,'Wait for the photo to finish.')
  crop?.()
  if(modal==='category')saveCategory()
  else if(modal==='person')savePerson()
  else if(modal==='gift')saveGift()
  else if(modal==='place'||modal==='idea')saveTravel()
  else if(modal==='plan')savePlan()
  else if(modal==='rates')saveRates()
  else if(modal==='filters'||modal==='searchfilters'){
   const f={order:val('order'),min:val('min'),max:val('max'),from:val('from'),to:val('to'),priority:on('priority')}
   requireOK(!Number.isNaN(amount(f.min))&&!Number.isNaN(amount(f.max))&&(!f.min||!f.max||amount(f.min)<=amount(f.max)),'Check the price range.','min')
   requireOK(!f.from||!f.to||f.from<=f.to,'Check the date range.','from')
   if(modal==='searchfilters'){globalFilter={...f,cat:val('category')};return search(false)}
   filter=f;closeSheet();render()
  }else if(['move','duplicate'].includes(modal)){
   const who=val('person'),dup=modal==='duplicate'
   if(dup)state.gifts.unshift({...draft,id:uid(),sample:false,person:who,added:today(),bought:'',paid:null,remindOn:'',buyOn:'',giveOn:''})
   else Object.assign(draft,{person:who,sample:false})
   changes((dup?'Copied to ':'Moved to ')+findP(who).name)
  }else if(modal==='buy'){
   const id=draft.id,was=clone(draft),bought=val('bought'),paid=amount(val('paid'))
   requireOK(validDate(bought)&&bought<=today(),'Check the purchase date.','bought')
   requireOK(!Number.isNaN(paid),'Check the actual price.','paid')
   Object.assign(draft,{bought,paid,paidCurrency:val('paidCurrency'),sample:false})
   changes('Saved in Bought',()=>{Object.assign(findG(id),was);changes('Purchase undone')})
  }else if(modal==='search')document.activeElement?.blur()
 }catch(err){if(err.message!=='_form'){console.error(err);notify('Check the form and try again.')}}
}
function privacy(){
 $$('.movingPhoto').forEach(el=>el.remove())
 state.prefs.mask=!state.prefs.mask
 toast.hidden=true;undoAction=null;query=''
 closeSheet();render();persist()
}
function act(a,id,el){
 if(!curtain.hidden&&a!=='reveal')return
 if(state.prefs.mask&&!['privacy','reveal','home','weekprev','weeknext','today','daypick','person','close','dismiss','status','cat'].includes(a)){notify('Tap the eye to show private details.');return}
 if(exitAnim||layer.hasAttribute('aria-busy'))return
 const g=id&&findG(id)
 switch(a){
  case 'reveal':curtain.hidden=true;app.inert=!layer.hidden;layer.inert=false;return
  case 'privacy':return privacy()
  case 'close':return dismissSheet()
  case 'dismiss':if(!hasEdits())dismissSheet();return
  case 'submit':return submit()
  case 'accept':{const f=confirmAction;confirmAction=null;return f?.()}
  case 'undo':{toast.hidden=true;const u=undoAction;undoAction=null;return u?.()}
  case 'home':return navigate()
  case 'person':return navigate(id)
  case 'daypick':if(performance.now()>ignoreTap)selectDay(id);return
  case 'today':return selectDay(today())
  case 'weekprev':return selectDay(shiftDay(selected,-7))
  case 'weeknext':return selectDay(shiftDay(selected,7))
  case 'plan':return planSheet(id)
  case 'reviewed':return markDone(g,'remindOn')
  case 'given':return markDone(g,'giveOn')
  case 'unset':$('[name="'+id+'"]',layer).value='';return
  case 'schedule':return scheduleDay()
  case 'plantype':planType=id;$$('.planswitch button',layer).forEach(b=>b.classList.toggle('active',b.dataset.id===id));return showPicks()
  case 'scheduleditem':return planSheet(id,planType)
  case 'schedulednew':return editGift('',pid||'me',planType)
  case 'add':return sheet('add','Add',`<div class="group">${row('newgift','Gift','New wish','',pid||'me')+row('newperson','UserRoundPlus','New person')+row('places','Plane','Travel','Destinations & ideas')+row('schedule','CalendarPlus','Schedule for '+dayLabel(selected,true))}</div>`,'','',true)
  case 'newperson':return editPerson('')
  case 'editperson':return editPerson(id)
  case 'deleteperson':return confirmIt('Remove person','Remove this person and their wishes?','Remove',()=>{
   const old=clone(state);state.people=state.people.filter(p=>p.id!==id);state.gifts=state.gifts.filter(x=>x.person!==id)
   if(pid===id)pid=''
   changes('Person removed',()=>{state=old;changes('Restored')})
  })
  case 'cancelcrop':case 'applycrop':
   if(a==='applycrop')crop?.()
   crop=null;$('.upload').outerHTML=uploadBox();return
  case 'upload':return $('#photoFile').click()
  case 'removephoto':draft.photo='';$('.upload').outerHTML=uploadBox();return
  case 'removeentry':el.closest('.entry').remove();return
  case 'addevent':$('#events').insertAdjacentHTML('beforeend',eventFields());$('#events .entry:last-child input').focus();return
  case 'addlink':$('#links').insertAdjacentHTML('beforeend',linkFields());$('#links .entry:last-child input').focus();return
  case 'places':return openPlaces()
  case 'viewphoto':return viewPhoto(id)
  case 'reorder':return togglePlaceOrder()
  case 'placeup':case 'placedown':return stepPlace(id,a)
  case 'clearplaces':travel.q='';$('#placeQuery').value='';renderPlaces();return
  case 'toggledone':{
   travel.hideDone=!travel.hideDone
   $('.ideaGroups').classList.toggle('hideDone',travel.hideDone)
   $('#tripProgress').innerHTML=ideaProgress(findPlace(travel.active));return
  }
  case 'placeslist':return showPlaces()
  case 'newplace':return editTravel(false)
  case 'openplace':return openPlace(id)
  case 'searchplace':return openPlace(id,true)
  case 'backdestination':return destinationSheet()
  case 'editplace':return editTravel(false,id)
  case 'newidea':return editTravel(true,'',id)
  case 'editidea':return editTravel(true,id)
  case 'checkidea':return checkIdea(id)
  case 'removetravel':return removeTravel()
  case 'dropidea':case 'dropplace':return dropTravel(a==='dropidea')
  case 'newgift':return editGift('',id)
  case 'editgift':return editGift(id)
  case 'detail':return detail(id)
  case 'move':case 'duplicate':return transfer(id,a==='duplicate')
  case 'buy':return buy(id)
  case 'unbuy':Object.assign(g,{bought:'',paid:null,sample:false});return changes('Returned to wishlist')
  case 'star':{
   g.star=!g.star;g.sample=false
   if(modal==='detail')detail(id)
   render();persist()
   const b=$$('[data-act=star]',app).find(x=>x.dataset.id===id)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)b?.animate?.([{transform:'scale(.7)'},{transform:'scale(1.24)'},{transform:'scale(1)'}],{duration:280})
   return
  }
  case 'deletegift':return confirmIt('Delete wish','Remove this wish from your list?','Delete',()=>{
   const idx=state.gifts.indexOf(g);state.gifts.splice(idx,1)
   changes('Wish removed',()=>{state.gifts.splice(idx,0,g);changes('Wish restored')})
  })
  case 'status':status=id;category='';filter=blank();render();return
  case 'filter':return filters()
  case 'cat':category=id;render();return
  case 'clear':if(modal==='searchfilters'){globalFilter={...blank(),cat:''};return search(false)}
   filter=blank();category='';closeSheet();render();return
  case 'searchfilters':return filters(true)
  case 'returnsearch':return search(false)
  case 'scope':scope=id;$('#modalHeading').textContent=scope==='star'?'Priorities':scope==='bought'?'Bought':'Search';return results()
  case 'priorities':case 'search':globalFilter={...blank(),cat:''};scope=a==='search'?'all':'star';query='';return search()
  case 'settings':return settings()
  case 'aipreview':return shareWithAI()
  case 'copyai':case 'shareai':case 'saveai':return sendBrief(a)
  case 'managecategories':return openCategories(modal==='settings'?'settings':'')
  case 'categories':return categoryManager()
  case 'addcategory':return editCategory(-1)
  case 'editcategory':return editCategory(+id)
  case 'categoryUp':return moveCategory(+id,-1)
  case 'categoryDown':return moveCategory(+id,1)
  case 'deletecategory':return removeCategory()
  case 'returncategory':return editCategory(editIndex)
  case 'confirmcategory':return confirmCategory()
  case 'updateapp':return updateApp(el)
  case 'rates':return rateSettings()
  case 'update':return updateRates(true)
  case 'json':case 'csv':return download(a)
  case 'import':$('#importer').value='';return $('#importer').click()

 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b)act(b.dataset.act,b.dataset.id||'',b)
})
document.addEventListener('input',e=>{
 if(modal==='ai'&&e.target.name==='aiQuestion')refreshBrief()
 if(e.target.name==='placeSearch'){travel.q=e.target.value;renderPlaces();$('#form').scrollTop=0}
 if(e.target.name==='pickplan')showPicks()
 if(e.target.name==='search'){query=e.target.value;results()}
 if(modal==='gift'&&['kind','currency','low','high'].includes(e.target.name))priceFields()
})
document.addEventListener('change',e=>{
 if(modal==='ai')return refreshBrief()
 if(e.target.name==='ideaKind')$('[name=title]',layer).placeholder=ideaHints[e.target.value]
 if(e.target.name==='jump'){selectDay(e.target.value);return}
 if(e.target.name==='gradients'){state.prefs.gradients=e.target.checked;render();persist()}
 if(e.target.id==='photoFile')readPhoto(e.target.files[0])
 if(e.target.id==='importer')restore(e.target.files[0])
 if(e.target.name==='onLeave'){state.prefs.onLeave=e.target.checked;persist()}
 if(modal==='gift'&&['kind','currency'].includes(e.target.name))priceFields()
})
document.addEventListener('keydown',e=>{
 if(!curtain.hidden)return
 if(e.target.closest('.weekday')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
  e.preventDefault()
  const day=e.target.dataset.id
  selectDay(e.key==='Home'?monday(day):e.key==='End'?shiftDay(monday(day),6):shiftDay(day,e.key==='ArrowRight'?1:-1))
  $('.lit')?.focus({preventScroll:true});return
 }
 if(e.key==='Escape'){if(modal)dismissSheet();else if(pid&&!wide.matches)navigate()}
 if(modal&&e.key==='Tab'){
  const all=$$('button,input,textarea,select,a',layer).filter(x=>x.getClientRects().length&&!x.disabled)
  if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1)?.focus()}
  else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0]?.focus()}
 }
})
function cover(){
 if(!state?.prefs.onLeave||state.prefs.mask)return
 toast.hidden=true
 if(modal){
  curtain.innerHTML=action('reveal',ic('EyeOff',30)+'Show my list','reveal')
  curtain.hidden=false;layer.inert=app.inert=true
 }else privacy()
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)cover()
 else if(state){fitHomeScreen();rollover();render();syncWindow();updateDaily()}
})
window.addEventListener('pagehide',cover)
window.addEventListener('online',()=>{if(state)updateDaily()})
wide.addEventListener('change',()=>{if(state)render()})
async function start(){
 let stored
 try{
  stored=await openDB();storeType='indexed'
  if(!stored&&localStorage.getItem(dbkey))stored=JSON.parse(localStorage.getItem(dbkey))
 }catch{
  try{stored=JSON.parse(localStorage.getItem(dbkey)||'null');storeType='local'}catch{}
 }
 stamp=stored?._stamp||''
 const migrateTravel=stored?.places?.some(d=>'person' in d||'wish' in d)||stored?.categories?.some(c=>'showPlaces' in c)
 baseline=unpack(stored)
 state=baseline?snapshot(baseline):firstRun()
 if(!stored||storeType==='memory'||migrateTravel)await persist()
 render(true)
 updateDaily()
 if('serviceWorker' in navigator){
  try{
   registration=await registerApp()
   await navigator.serviceWorker.ready;offline=true
   if(modal==='settings')settings()
  }catch{offline=false}
 }
}
start().catch(e=>{console.error(e);app.innerHTML='<div class="empty">Wishes could not start. Reload to try again.</div>'})

