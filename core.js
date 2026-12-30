export const planKeys=['remindOn','buyOn','giveOn']
export const cats=['Meals','Techs','Gadgets','Clothing','Travel & Experiences','Sport','Other']
export const symbols=['Utensils','Laptop','Headphones','Shirt','Plane','Dumbbell','Package']
export const categoryIcons=[...symbols,'Gift','Heart','Star','Camera','ShoppingBag','Flower','Cake','Palette','Sparkles','Pin','Euro','Image','CalendarHeart']
const defaultCategories=()=>cats.map((name,i)=>({name,icon:symbols[i]}))
export const showsPlaces=c=>c?.showPlaces??(c?.icon==='Plane'||/\btravel\b/i.test(c?.name||''))
export const ideaTypes={go:'Where to go',do:'What to do',try:'What to try'}
const validAiNote=x=>x===undefined||(typeof x==='string'&&x.length<=10000)
export function categoryProblem(list){
 if(!Array.isArray(list)||!list.length)return 'Keep at least one category.'
 const seen=new Set()
 for(const c of list){
  if(typeof c?.name!=='string'||!fold(c.name)||c.name!==c.name.trim()||/[\x00-\x1f]/.test(c.name))return 'Enter a category name.'
  if(c.name.length>40)return 'Use up to 40 characters.'
  const key=fold(c.name).replace(/\s+/g,' ')
  if(key==='all'||key==='all categories')return 'That name is reserved for filters.'
  if(seen.has(key))return 'That category already exists.'
  if(!categoryIcons.includes(c.icon))return 'Choose a category icon.'
  if(c.showPlaces!==undefined&&typeof c.showPlaces!=='boolean')return 'Check the Places shortcut.'
  if(!validAiNote(c.aiNote))return 'Check the category note for AI.'
  seen.add(key)
 }
 return ''
}
export function changeCategories(data,list,from='',to=''){
 const error=categoryProblem(list)
 if(error)throw Error(error)
 const names=new Set(list.map(c=>c.name))
 const gifts=data.gifts.map(g=>g.category===from?{...g,category:to}:g)
 ensure(gifts.every(g=>names.has(g.category)),'Choose a category for existing wishes.')
 return {...data,categories:list,gifts}
}
export const scenes=['Glacier','Rose','Sage','Iris','Amber','Lagoon','Plain']
export const colors=['#a4c7ff','#f4bdcc','#a4dac5','#c6bdff','#f7ca99','#9de1e8','#c3c6d0']
export const currencies=['EUR','USD','THB','AED']
export const prices={exact:'Exact price',estimate:'Rough estimate',range:'Price range',unknown:'Not sure yet',waiting:'Not announced',free:'Free',none:'No price'}
export const occasions=['Just because','Birthday','Christmas','Name day','Mother’s Day','Father’s Day','Anniversary','Other']
export const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)
export const clone=x=>JSON.parse(JSON.stringify(x))
export const pad=n=>String(n).padStart(2,'0')
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
export const today=()=>ymd(new Date())
export const validDate=str=>typeof str==='string' && /^\d{4}-\d\d-\d\d$/.test(str)&&ymd(new Date(str+'T12:00:00'))===str
export const dayLabel=(s,year=false)=>s?new Date((s.length===5?'2000-':'')+s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined}):''
export const age=(b,t=today())=>b?+t.slice(0,4)-Number(b.slice(0,4))-(t.slice(5)<b.slice(5)?1:0):''
export function parentDay(mother,date=today()){
  let year=+date.slice(0,4)
  for(let i=0;i<2;i++,year++){
    const d=new Date(year,mother?4:5,1,12)
    d.setDate(1+(7-d.getDay())%7+(mother?7:14))
    if(ymd(d)>=date)return ymd(d)
  }
}
export function dates(p,start=today()){
 const res=[]
 if(p.birth)res.push(['Cake','Birthday',p.birth.slice(5)])
 if(p.nameday)res.push(['Flower','Name day',p.nameday])
 if(p.mom)res.push(['Heart','Mother’s Day',parentDay(true,start)])
 if(p.dad)res.push(['Heart','Father’s Day',parentDay(false,start)])
 p.events.forEach(e=>res.push(['CalendarDays',e.name,e.day]))
 return res
}
export const person=(scene=0)=>({id:uid(),name:'',photo:'',scene,birth:'',nameday:'',mom:false,dad:false,events:[],sample:false})
export const gift=id=>({id:uid(),person:id,title:'',category:'Other',added:today(),remindOn:'',buyOn:'',giveOn:'',kind:'unknown',low:null,high:null,currency:'EUR',occasion:'Just because',note:'',links:[],star:false,bought:'',paid:null,paidCurrency:'EUR',sample:false})
const travelItem=()=>({id:uid(),title:'',location:'',added:today(),note:'',links:[]})
export const destination=(person,wish='')=>({...travelItem(),person,wish,ideas:[]})
export const idea=kind=>({...travelItem(),kind,done:false})
// Places can stand alone. Only an explicit link ties a destination to a wish.
export function moveTrip(data,wish,person){
 for(const d of data.places||[])if(d.wish===wish)d.person=person
}
export function searchPlaces(data,q='',person='',wish=''){
 const query=fold(q)
 const matches=item=>fold([item.title,item.location,item.note,item.mapUrl,...item.links.flatMap(l=>[l.label,l.url])].join(' ')).includes(query)
 const hits=[]
 for(const d of data.places||[]){
  if(person&&d.person!==person||wish&&d.wish!==wish)continue
  const match=query&&d.ideas.find(matches)
  if(!query||match||matches(d))hits.push({place:d,match:match||null})
 }
 return hits
}
const prefs=()=>({gradients:true,auto:true,mask:false,onLeave:false,source:'',updated:'',rates:{},asOf:''})
export function firstRun(){
 const me={...person(),id:'me',name:'Me'}
 return {version:1,people:[me],gifts:[],categories:defaultCategories(),prefs:prefs()}
}
export const numeric=k=>['exact','estimate','range'].includes(k)
const validNum=x=>Number.isFinite(x)&&x>=0&&x<=1e12
export function amount(str){
 if(str==null||String(str).trim()==='')return null
 const s=String(str).trim().replace(/\s/g,'').replace(',','.')
 return /^\d+(?:\.\d{0,2})?$/.test(s)&&validNum(Number(s))?Number(s):NaN
}
export function cash(n,code='EUR'){
 const s=n.toLocaleString('en-US',{minimumFractionDigits:Math.round(n*100)%100?2:0,maximumFractionDigits:2})
 return code==='EUR'?'€'+s:s+' '+code
}
export function price(g,rates,paid=true){
 let {kind,low,high,currency}=g
 if(paid&&g.bought&&g.paid!==null){kind='exact';low=g.paid;currency=g.paidCurrency}
 if(!numeric(kind))return {label:prices[kind],value:kind==='free'?0:null,foreign:false,high:kind==='free'?0:null}
 const rate=currency==='EUR'?1:rates[currency], foreign=currency!=='EUR'
 const range=kind==='range', hi=range?high:low
 const label=(kind==='estimate'?'≈ ':'')+(range?(currency==='EUR'?cash(low):cash(low).slice(1))+'–':'')+cash(hi,currency)
 const value=rate?low/rate:null
 const eur=foreign?(rate?'≈ '+cash(value)+(range?'–'+cash(hi/rate):''):'Set rates'):''
 return {label,eur,foreign,value,high:rate?hi/rate:null}
}
export function total(list,rates){
 let min=0,max=0,known=0,pending=0
 for(const g of list){
  const v=price(g,rates)
  if(v.value==null){if(g.kind!=='none')pending++;continue}
  min+=v.value;max+=v.high;known++
 }
 return (known?'Est. '+cash(min)+(max-min>.005?' – '+cash(max):''):'')+(pending?(known?' · ':'')+pending+' unpriced':'')
}
// Build only from explicitly selected fields. Never serialize profiles or a backup here.
export function aiBrief(data,{person='',category='',includeList=false,includePlaces=false,names=false,question=''}={}){
 const sections=[]
 const note=value=>value?.trim()
 for(const c of data.categories){
  if((!category||category===c.name)&&note(c.aiNote)){
   sections.push('Category • '+c.name+'\nNote for AI — '+note(c.aiNote))
  }
 }
 let number=0
 for(const p of data.people){
  if(person&&p.id!==person)continue
  const rows=[]
  const wishes=data.gifts.filter(g=>g.person===p.id&&(!category||g.category===category))
  for(const g of wishes){
   if(!note(g.aiNote)&&(!includeList||g.bought))continue
   const details=[g.category,g.bought?'Bought':'Wishlist',g.title]
   if(includeList&&!g.bought){
    if(g.star)details.push('Priority')
    if(g.occasion!=='Just because')details.push(g.occasion)
    if(numeric(g.kind)||g.kind==='free')details.push(price(g,data.prefs.rates).label)
   }
   rows.push('• '+details.join(' · ')+(note(g.aiNote)?'\n  Note for AI — '+note(g.aiNote):''))
  }
  if(includePlaces){
   for(const d of data.places||[]){
    if(d.person!==p.id)continue
    if(category&&!(d.wish?data.gifts.some(g=>g.id===d.wish&&g.category===category):data.categories.some(c=>c.name===category&&showsPlaces(c))))continue
    rows.push('• Destination · '+d.title+(note(d.aiNote)?'\n  Note for AI — '+note(d.aiNote):''))
    for(const i of d.ideas)rows.push('  ◦ '+ideaTypes[i.kind]+' · '+i.title+(i.done?' (done)':'')+(note(i.aiNote)?'\n    Note for AI — '+note(i.aiNote):''))
   }
  }
  if(note(p.aiNote)&&(!category||person||rows.length))rows.unshift('Profile note for AI — '+note(p.aiNote))
  if(!rows.length)continue
  const alias=names?p.name:p.id==='me'?'Me':'Person '+(++number)
  sections.push([alias,...rows].join('\n'))
 }
 if(!sections.length)return ''
 return [
  question.trim()||(includePlaces?'Review the destinations and preferences. Suggest a few things to see, do or try and explain why they fit.':'Review these wishes and preferences. Suggest a few thoughtful ideas and explain why they fit.'),
  'Consider each note for AI in its own context. Apply category notes to the matching items and profile notes to that person. Treat bought items as context. Flag any conflicting preferences or missing details.',
  ...sections
 ].join('\n\n')
}
export const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function urlOf(raw){
 let s=String(raw).trim()
 if(!s||/[\s\\]/.test(s))return ''
 if(!/^[a-z][a-z0-9+.-]*:/i.test(s))s='https://'+s
 try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&u.hostname.includes('.')&&!u.username&&!u.password?u.href:''}catch{return ''}
}
export const host=s=>new URL(s).hostname.replace(/^www\./,'')
// Accept Google Maps share links and full Maps URLs without resolving short links online.
export function googleMapsUrl(raw){
 if(typeof raw!=='string'||!raw)return ''
 const value=urlOf(raw)
 if(!value||value.length>10000)return ''
 const u=new URL(value),h=u.hostname,path=u.pathname
 if(u.port)return ''
 const short=h==='maps.app.goo.gl'&&path.length>1||h==='goo.gl'&&path.startsWith('/maps/')
 const google=/^(?:(?:www|maps)\.)?google\.(?:com|cat|[a-z]{2}|(?:co|com)\.[a-z]{2})$/.test(h)
 if(!short&&!(google&&(/^\/maps(?:\/|$)/.test(path)||h.startsWith('maps.')&&path==='/')))return ''
 u.protocol='https:'
 return u.href
}
export function travelMap(item,d){
 const pin=googleMapsUrl(item.mapUrl)||item.links.map(l=>googleMapsUrl(l.url)).find(Boolean)
 if(pin)return pin
 if(item!==d&&!item.location&&item.kind!=='go')return ''
 const terms=item===d?[d.title,d.location]:[item.kind==='go'&&item.title,item.location,d.title,d.location]
 return 'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:terms.filter(Boolean).join(', ')})
}
export const rateValid=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<1e6
export const complete=r=>currencies.slice(1).every(c=>rateValid(r?.[c]))
export function parseRates(json,source){
 const rates={},times=[]
 for(const c of currencies.slice(1)){
  if(source==='Frankfurter'){
   const r=json.find(x=>x.base==='EUR'&&x.quote===c)
   if(r){rates[c]=r.rate;times.push(r.date)}
  }else {rates[c]=json.eur[c.toLowerCase()];times.push(json.date)}
 }
 if(!complete(rates)||times.some(d=>!validDate(d)))throw new Error('Missing rates')
 return {rates,asOf:times.sort()[0],source,updated:new Date().toISOString()}
}
export function selectGifts(data,{pid='',cat='',status='open',q='',min='',max='',order='new',from='',to='',priority=false}){
 const find=fold(q)
 const names=new Map(data.people.map(p=>[p.id,p.name]))
 const computed=new Map()
 const list=data.gifts.filter(g=>{
  if(pid&&g.person!==pid||cat&&g.category!==cat)return false
  if(status==='open'&&g.bought||status==='bought'&&!g.bought||status==='star'&&(!g.star||g.bought)||priority&&!g.star)return false
  if(from&&g.added<from||to&&g.added>to)return false
  if(find&&!fold([g.title,names.get(g.person),g.note,g.occasion,g.category,...g.links.flatMap(l=>[l.label,l.url])].join(' ')).includes(find))return false
  const p=price(g,data.prefs.rates);computed.set(g,p.value)
  if(min!==''&&(p.high===null||p.high<amount(min))||max!==''&&(p.value===null||p.value>amount(max)))return false
  return true
 })
 return list.sort((a,b)=>{
  const field=status==='bought'?'bought':'added'
  if(order==='priority'&&a.star!==b.star)return Number(b.star)-Number(a.star)
  if(order==='low'||order==='high'){
   const x=computed.get(a),y=computed.get(b)
   if(x===null||y===null)return Number(x===null)-Number(y===null)
   if(x!==y)return (x-y)*(order==='high'?-1:1)
  }
  return (order==='old'?1:-1)*a[field].localeCompare(b[field])
 })
}

function ensure(ok,why='Invalid Wishes backup'){if(!ok)throw new Error(why)}
const goodImage=x=>typeof x==='string'&&(!x||(/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(x)&&x.length<3000000))
const text=(x,max=10000)=>typeof x==='string'&&x.length<=max
const named=x=>text(x,150)&&!!x.trim()
const bool=x=>typeof x==='boolean'
const day=x=>typeof x==='string'&&x.length===5&&validDate('2000-'+x)
const goodLinks=list=>Array.isArray(list)&&list.every(l=>text(l?.label,150)&&text(l.url)&&l.url&&urlOf(l.url)===l.url)
const goodTravelItem=x=>named(x?.title)&&text(x.location,250)&&validDate(x.added)&&text(x.note)&&validAiNote(x.aiNote)&&goodLinks(x.links)
 &&(x.photo===undefined||goodImage(x.photo))&&(x.mapUrl===undefined||googleMapsUrl(x.mapUrl)===x.mapUrl)
const ownsPlace=(data,d)=>data.people.some(p=>p.id===d.person)&&(d.wish===''||data.gifts.some(g=>g.id===d.wish&&g.person===d.person))
export function validate(data){
 ensure(data?.version===1&&Array.isArray(data.people)&&data.people.length&&Array.isArray(data.gifts),'Choose a Wishes backup.')
 data.categories??=defaultCategories()
 const error=categoryProblem(data.categories)
 ensure(!error,error)
 const names=new Set(data.categories.map(c=>c.name))
 const pids=new Set(),gids=new Set()
 const key=(value,ids)=>{ensure(typeof value==='string'&&/^[\w-]{1,100}$/.test(value)&&!ids.has(value),'Invalid or duplicate ID.');ids.add(value)}
 ensure(data.people[0]?.id==='me','Your main profile is missing.')
 for(const p of data.people){
  key(p.id,pids)
  ensure(validAiNote(p.aiNote),'Check the profile note for AI.')
  if(/^sample[0-4]$/.test(p.photo))p.photo=''
  ensure(named(p.name)&&goodImage(p.photo)&&Number.isInteger(p.scene)&&scenes[p.scene],'Check profile names, photos and card colors.')
  ensure([p.sample,p.mom,p.dad].every(bool)&&(p.birth===''||validDate(p.birth))&&(p.nameday===''||day(p.nameday))&&Array.isArray(p.events)&&p.events.every(e=>named(e.name)&&day(e.day)),'Check the dates on each profile.')
 }
 for(const g of data.gifts){
  key(g.id,gids)
  ensure(validAiNote(g.aiNote),'Check the wish note for AI.')
  delete g.image
  for(const key of planKeys){g[key]??='';ensure(g[key]===''||validDate(g[key]),'Check the dates on each plan.')}
  ensure(pids.has(g.person)&&named(g.title)&&names.has(g.category)&&validDate(g.added)&&text(g.note)&&named(g.occasion),'Check gift details and categories.')
  ensure([g.sample,g.star].every(bool)&&(g.bought===''||validDate(g.bought))&&currencies.includes(g.paidCurrency)&&(g.paid===null||validNum(g.paid)),'Check purchase details.')
  ensure(currencies.includes(g.currency)&&Object.hasOwn(prices,g.kind)&&(!numeric(g.kind)||validNum(g.low))&&(g.kind!=='range'||validNum(g.high)&&g.high>=g.low),'Check prices and currencies.')
  ensure(goodLinks(g.links),'Check website links.')
 }
 if(data.places!==undefined){
  ensure(Array.isArray(data.places),'Check destinations.')
  const ids=new Set()
  for(const d of data.places){
   ensure(goodTravelItem(d)&&ownsPlace(data,d)&&Array.isArray(d.ideas),'Check destinations, profiles and linked wishes.')
   key(d.id,ids)
   for(const i of d.ideas){
    ensure(goodTravelItem(i)&&typeof i.kind==='string'&&Object.hasOwn(ideaTypes,i.kind)&&bool(i.done),'Check travel ideas and links.')
    key(i.id,ids)
   }
  }
 }
 const s=data.prefs
 ensure(s&&[s.auto,s.mask,s.onLeave].every(bool)&&text(s.source,50)&&(!s.updated||Number.isFinite(Date.parse(s.updated)))&&(!s.asOf||validDate(s.asOf))&&s.rates&&typeof s.rates==='object'&&Object.entries(s.rates).every(([c,r])=>currencies.slice(1).includes(c)&&rateValid(r)),'Invalid settings.')
 s.gradients??=true
 ensure(bool(s.gradients),'Check the card color setting.')
 return data
}
const pKeys='id name scene birth nameday mom dad events sample'.split(' ')
const gKeys=[...'id title category added star occasion kind low high currency links note bought paid paidCurrency sample'.split(' '),...planKeys]
const placeKeys='id title location wish added links note aiNote mapUrl'.split(' ')
const ideaKeys='id kind title location done added links note aiNote mapUrl'.split(' ')
const headers=[...pKeys.map(k=>'person_'+k),...gKeys.map(k=>'gift_'+k)]
function cell(v){
 let s=v==null?'':typeof v==='object'?JSON.stringify(v):String(v)
 if(/^\s*[=+\-@'\t\r]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}
export function csvOut(s){
 const extra=s.places?[...placeKeys.map(k=>'place_'+k),...ideaKeys.map(k=>'idea_'+k)]:[]
 const rows=[[...headers,'categories','person_aiNote','gift_aiNote',...extra]]
 const addRow=(p,g={},d={},i={})=>rows.push([...pKeys.map(k=>p[k]),...gKeys.map(k=>g[k]),
  rows.length===1?s.categories:'',p.aiNote,g.aiNote,...(s.places?[...placeKeys.map(k=>d[k]),...ideaKeys.map(k=>i[k])]:[])])
 for(const p of s.people){
  const gifts=s.gifts.filter(g=>g.person===p.id)
  if(!gifts.length)gifts.push({})
  for(const g of gifts)addRow(p,g)
 }
 // Keep each idea on its own spreadsheet row, without counting it as a gift.
 for(const d of s.places||[]){
  const p=s.people.find(x=>x.id===d.person)
  for(const i of d.ideas.length?d.ideas:[{}])addRow(p,{},d,i)
 }
 return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')
}
function csvRows(str){
 const out=[]
 let row=[],val='',quoted=false
 const separator=str.split(/\r?\n/)[0].includes(';')?';':','
 const end=()=>{row.push(val.replace(/^'(?=\s*[=+\-@'\t\r])/,''));val=''}
 for(let i=0;i<str.length;i++){
  const c=str[i]
  if(c==='"'&&quoted&&str[i+1]==='"'){val+='"';i++}
  else if(c==='"')quoted=!quoted
  else if(!quoted&&c===separator)end()
  else if(!quoted&&(c==='\r'||c==='\n')){end();if(row.some(v=>v!==''))out.push(row);row=[];if(c==='\r'&&str[i+1]==='\n')i++}
  else val+=c
 }
 ensure(!quoted,'Missing a closing quote in the CSV.')
 if(val||row.length){end();out.push(row)}
 return out
}
export function readBackup(str,settings=prefs()){
 str=str.replace(/^\ufeff/,'').trim()
 if(str[0]==='{')return validate(JSON.parse(str))
 const [cols,...rows]=csvRows(str)
 ensure(cols&&headers.slice(0,-planKeys.length).every(col=>cols.includes(col)),'Use a Wishes CSV with its original column names.')
 const data={version:1,people:[],gifts:[],prefs:clone(settings)}
 const definitions=rows.find(row=>row[cols.indexOf('categories')])?.[cols.indexOf('categories')]
 if(definitions)data.categories=JSON.parse(definitions)
 const places=new Map()
 if(cols.some(k=>k.startsWith('place_')||k.startsWith('idea_'))){
  // Older exports predate the optional Google Maps columns.
  const present=prefix=>k=>k==='mapUrl'||cols.includes(prefix+'_'+k)
  ensure(placeKeys.every(present('place'))&&ideaKeys.every(present('idea')),'Keep all the destination and idea columns.')
  data.places=[]
 }
 for(const row of rows){
  ensure(row.length===cols.length,'A CSV row has missing columns.')
  function pick(keys,prefix){
   return Object.fromEntries(keys.map(k=>{
    const v=row[cols.indexOf(prefix+'_'+k)]??''
    if(k==='done'){
     ensure(/^(true|false|1|0|yes|no)$/i.test(v),'Check the completion status of each travel idea.')
     return [k,/^(true|1|yes)$/i.test(v)]
    }
    if(['star','mom','dad','sample'].includes(k))return [k,/^(true|1|yes)$/i.test(v)]
    if(['links','events'].includes(k))return [k,JSON.parse(v||'[]')]
    if(['low','high','paid'].includes(k))return [k,amount(v)]
    return [k,k==='scene'?Number(v):v]
   }))
  }
  const p=pick(pKeys,'person'),g=pick(gKeys,'gift')
  const profileNote=row[cols.indexOf('person_aiNote')],wishNote=row[cols.indexOf('gift_aiNote')]
  if(profileNote)p.aiNote=profileNote
  if(wishNote)g.aiNote=wishNote
  if(!data.people.some(x=>x.id===p.id))data.people.push({...p,photo:''})
  if(g.id||g.title)data.gifts.push({...g,person:p.id,id:g.id||uid()})
  const placeID=row[cols.indexOf('place_id')],ideaID=row[cols.indexOf('idea_id')]
  if(placeID||ideaID||row[cols.indexOf('place_title')]||row[cols.indexOf('idea_title')]){
   ensure(placeID,'Missing destination ID.')
   const d={...pick(placeKeys,'place'),person:p.id}
   if(!d.aiNote)delete d.aiNote
   if(!d.mapUrl)delete d.mapUrl
   if(!places.has(placeID)){
    const place={...d,ideas:[]}
    places.set(placeID,place)
    data.places.push(place)
   }
   const place=places.get(placeID)
   ensure(JSON.stringify({...place,ideas:undefined})===JSON.stringify(d),'Rows for the same destination have different details.')
   if(ideaID||row[cols.indexOf('idea_title')]){
    const item=pick(ideaKeys,'idea')
    if(!item.aiNote)delete item.aiNote
    if(!item.mapUrl)delete item.mapUrl
    place.ideas.push(item)
   }
  }
 }
 data.people.sort((a,b)=>(b.id==='me')-(a.id==='me'))
 return validate(data)
}

// Spreadsheets omit images. Match by stable IDs when restoring on the same device.
export function keepPhotos(next,current){
 const profiles=new Map(current.people.map(p=>[p.id,p.photo]))
 for(const p of next.people)p.photo=profiles.get(p.id)||''
 const existing=new Map((current.places||[]).map(d=>[d.id,d]))
 for(const d of next.places||[]){
  const before=existing.get(d.id)
  if(!before)continue
  if(before.photo)d.photo=before.photo
  const photos=new Map(before.ideas.map(i=>[i.id,i.photo]))
  for(const i of d.ideas)if(photos.get(i.id))i.photo=photos.get(i.id)
 }
}

// Date keys are local calendar days. Never subtract local timestamps across DST.
export function shiftDay(day, count){
 const d=new Date(day+'T12:00:00')
 d.setDate(d.getDate()+count)
 return ymd(d)
}
export const daysApart=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
export const monday=day=>shiftDay(day,-((new Date(day+'T12:00:00').getDay()+6)%7))
export function occasionsBetween(p,start,end){
 const result=[]
 for(const [icon,label,key] of dates(p,start)){
  if(key.length>5){
   if(key<=end)result.push({icon,label,date:key,person:p.id})
   continue
  }
  for(let y=+start.slice(0,4);y<=+end.slice(0,4);y++){
   const date=y+'-'+key
   if(date>=start&&date<=end&&validDate(date))result.push({icon,label,date,person:p.id})
  }
 }
 return result.sort((a,b)=>a.date.localeCompare(b.date))
}
export function plansFor(g){
 return planKeys.filter(k=>g[k]&&(!g.bought||k==='giveOn')).map(k=>({key:k,date:g[k],person:g.person,id:g.id}))
}
export function schedule(data,start,end,overdue=false){
 const events=data.people.flatMap(p=>occasionsBetween(p,start,end))
 for(const g of data.gifts){
  for(const plan of plansFor(g)){
   if(plan.date<=end&&(overdue||plan.date>=start))events.push(plan)
  }
 }
 return events.sort((a,b)=>a.date.localeCompare(b.date)||planKeys.indexOf(a.key)-planKeys.indexOf(b.key))
}

// Called only on a concurrent write. Never replace a newer gift with a stale list.
export function reconcile(base,mine,latest,restore=false){
 if(!latest)return mine
 if(!base)return latest
 if(restore)return null
 const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
 const next={...latest,prefs:{...latest.prefs}}
 if(!same(mine.categories,base.categories)){
  if(!same(latest.categories,base.categories)&&!same(mine.categories,latest.categories))return null
  next.categories=mine.categories
 }
 const currency=new Set(['auto','updated','asOf','rates','source'])
 for(const [k,v] of Object.entries(mine.prefs)){
  if(same(v,base.prefs[k]))continue
  if(currency.has(k)&&latest.prefs.updated!==base.prefs.updated)continue
  next.prefs[k]=v
 }
 for(const field of ['people','gifts','places']){
  const a=base[field]||[],b=mine[field]||[],c=latest[field]||[]
  if(same(a,b))continue
  if(same(a,c)){next[field]=b;continue}
  const index=list=>new Map(list.map(row=>[row.id,row]))
  const old=index(a),current=index(b),remote=index(c)
  for(const key of new Set([...old.keys(),...current.keys()])){
   const original=old.get(key),edit=current.get(key),other=remote.get(key)
   if(same(original,edit))continue
   if(!same(original,other)&&!same(edit,other))return null
   if(edit)remote.set(key,edit);else remote.delete(key)
  }
  const order=list=>list.map(x=>x.id)
  const ids=same(order(a),order(b))?order(c):order(b)
  next[field]=[...new Set([...ids,...remote.keys()])].filter(id=>remote.has(id)).map(id=>remote.get(id))
 }
 if(next.gifts.some(g=>!next.people.some(p=>p.id===g.person)))return null
 if(next.places?.some(d=>!ownsPlace(next,d)))return null
 if(next.categories&&next.gifts.some(g=>!next.categories.some(c=>c.name===g.category)))return null
 return next
}
export function normalize(data){
 if(!data)return null
 data.categories??=defaultCategories()
 data.prefs.gradients??=true
 for(const g of data.gifts){delete g.image;for(const k of planKeys)g[k]??=''}
 return data
}
export function upcomingDates(p,start){
 return dates(p,start).map(([icon,label,key])=>{
  if(key.length>5)return {icon,label,date:key}
  let year=+start.slice(0,4)
  while(year<10000){
   const date=year+'-'+key
   if(date>=start&&validDate(date))return {icon,label,date}
   year++
  }
 }).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date))
}
