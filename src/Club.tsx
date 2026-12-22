import {useState,useEffect} from 'react'
import {supabase} from './supabase'
import {Bell,Trophy} from 'lucide-react'
import './clubhouse.css'
const db=supabase!
const supported='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
if(supported) navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.route?.startsWith('#'))location.hash=e.data.route})
async function device(){
 const reg=await navigator.serviceWorker.getRegistration('/')
 return reg?.pushManager.getSubscription()
}
export async function disconnect(){
 if(!supported)return
 const sub=await device()
 if(sub){
  await sub.unsubscribe()
  await db.from('sf_devices').delete().eq('endpoint',sub.endpoint)
 }
}
export function Alerts(){
 const [hours,choose]=useState(2),[active,enable]=useState(0),[key,set]=useState(''),[busy,lock]=useState(false),[message,say]=useState('')
 useEffect(()=>{
 if(!supported)return
 async function init(){
  const {data,error}=await db.rpc('push_public_key')
  if(error||!data)throw Error('Could not load notification settings. Reopen this page to retry.')
  await navigator.serviceWorker.register('/club-worker.js')
  const reg=await navigator.serviceWorker.ready
  const sub=await reg.pushManager.getSubscription()
  if(sub){
   const r=await db.from('sf_devices').select('hours').eq('endpoint',sub.endpoint).maybeSingle()
   if(r.error)throw r.error
   if(r.data){enable(r.data.hours);choose(r.data.hours)}
   else await sub.unsubscribe()
  }
  set(data)
 }
 init().catch(e=>say(e.message))
 },[])
 async function change(off=false){
 lock(true);say('')
 try{
 if(off){await disconnect();enable(0);say('Notifications are off on this device.');return}
 if(await Notification.requestPermission()!=='granted')throw Error('Allow notifications in your device settings, then try again.')
 const reg=await navigator.serviceWorker.ready
 const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
 const {error}=await db.from('sf_devices').upsert({endpoint:sub.endpoint,keys:sub.toJSON().keys,hours})
 if(error)throw error
 enable(hours);say('Saved for this device.')
 }catch(e:any){say(e.message||'Unable to save notifications.')}finally{lock(false)}
 }
 return <section className="clubBox"><small>THIS DEVICE</small><h2><Bell size={22}/> Phone notifications</h2>
 {supported?<><p>Get the latest Journal post or release note, otherwise a collection reminder. Runs around the clock until you turn it off or sign out.</p>
 <div className="refine"><select aria-label="Notification interval" value={hours} onChange={e=>choose(+e.target.value)}><option value={2}>Every 2 hours</option><option value={1}>Every hour</option></select>
 <button className="primary" disabled={!key||busy||active===hours} onClick={()=>change()}>{active?active===hours?'Enabled':'Save interval':'Enable notifications'}</button>
 {!!active&&<button disabled={busy} onClick={()=>change(true)}>Turn off</button>}</div></>:<p>On iPhone, add this site to your Home Screen in Safari and open it there. On Android, open it in a browser with Web Push support.</p>}
 <p role="status">{message}</p></section>
}
export function useVisits(){
 const [days,set]=useState(0),[award,show]=useState<number|null>(null)
 useEffect(()=>{
 let last=''
 const visit=async()=>{
 const day=new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})
 if(document.hidden||last===day)return
 const {data,error}=await db.rpc('visit_receipt')
 if(!error){set(data.days);show(old=>old&& !data.earned?old:data.earned);last=day}
 }
 void visit();document.addEventListener('visibilitychange',visit)
 window.addEventListener('focus',visit)
 return()=>{document.removeEventListener('visibilitychange',visit);window.removeEventListener('focus',visit)}
 },[])
 useEffect(()=>{if(award===null)return;const t=setTimeout(()=>show(null),4800);return()=>clearTimeout(t)},[award])
 return {days,award,dismiss:()=>show(null)}
}
const metals=['Copper','Jade','Sapphire','Ruby','Gold','Prism']
export function Progress({days}:{days:number}){
 if(!days)return null
 const rank=Math.floor(days/20)
 return <section className="clubBox milestones"><div><small><Trophy size={16}/> VISIT REWARDS　/　{days} ACTIVE {days===1?'DAY':'DAYS'}</small>
 <h2>{days*10+rank*200} XP</h2><p>{rank?metals[(rank-1)%6]+' frame equipped · ':''}10 XP per active day. Missed days don’t reset progress.</p></div>
 <div><strong>{20-days%20} days to {metals[rank%6]} · +200 XP</strong>
 <div className="stamps" aria-hidden="true">{Array.from({length:20},(_,i)=><i className={i<days%20?'lit':''} key={i}/>)}</div>
 <p>Every 20 days your profile frame changes. One visit per day, India time.</p></div></section>
}
const names='Ace Pilot Champ Echo Rider Velvet Nova Blaze Queen Frost Raven Scout Corsair Volt Sage Tide Ronin Regent Rogue Lotus Arrow Hex Diva Lens Shadow Fjord Doc Gold Captain King Orbit Willow Riot Pearl Rush Mystic'.split(' ')
export function Faces({pick,disabled}:{pick:(src:string)=>void;disabled:boolean}){
 const [pending,wait]=useState(false),[error,say]=useState('')
 async function select(i:number){
 wait(true);say('')
 try{
 const r=await fetch('/faces/'+i+'.jpg')
 if(!r.ok)throw Error()
 const blob=await r.blob()
 if(blob.type!=='image/jpeg')throw Error()
 const reader=new FileReader()
 reader.onload=()=>{pick(String(reader.result));wait(false)}
 reader.onerror=()=>{say('Try again.');wait(false)}
 reader.readAsDataURL(blob)
 }catch{say('Could not load this portrait.');wait(false)}
 }
 return <details className="faces"><summary>Choose an avatar · 36</summary><div>{names.map((name,i)=><button type="button" disabled={pending||disabled} key={name} title={name} onClick={()=>select(i)}><img loading="lazy" src={'/faces/'+i+'.jpg'} alt={name}/></button>)}</div><p role="status">{error}</p></details>
}
