import Spotlight from './Spotlight'
import {useState,useEffect,useRef} from 'react'
import type {User} from '@supabase/supabase-js'
import {Plane,LogOut,Sun,Moon,Gamepad2,Film,BookOpen,Radio,ArrowUpRight,Snowflake} from 'lucide-react'
import Library from './Library'
import {lazy,Suspense} from 'react'
const ScreenFile=lazy(()=>import('./ScreenFile'))
import Blogs from './Blogs'
import Updates from './Updates'
import {supabase} from './supabase'
const db=supabase!
const owner='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'
type Profile={display_name:string;username:string;avatar:string}
function Editor({profile,id,finish}:{profile:Profile;id:string;finish:(p?:Profile)=>void}){
 const [form,set]=useState(profile),[img,image]=useState<HTMLImageElement>(),[zoom,z]=useState(1),[x,X]=useState(50),[y,Y]=useState(50),[error,err]=useState(''),[busy,lock]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null),dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{dialog.current?.showModal()},[])
 useEffect(()=>{if(img){const size=Math.min(img.width,img.height)/zoom
 canvas.current?.getContext('2d')?.drawImage(img,(img.width-size)*x/100,(img.height-size)*y/100,size,size,0,0,384,384)}},[img,x,y,zoom])
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)finish()}}><form className="modal edit-form" onSubmit={async e=>{
 e.preventDefault();lock(true)
 const p={...form,display_name:form.display_name.trim(),avatar:img?canvas.current!.toDataURL('image/jpeg',.87):form.avatar}
 const {error}=await db.from('sf_profiles').upsert({...p,id})
 if(error){err(error.code==='23505'?'Username taken. Choose another.':error.message);lock(false)}else finish(p)
 }}>
 <small>PASSENGER DETAILS</small><h2>Edit profile</h2>
 <label>Name<input required maxLength={50} value={form.display_name} onChange={e=>set({...form,display_name:e.target.value})}/></label>
 <label>Username<input required pattern="[a-z0-9_]{3,25}" title="3–25 letters, digits or underscores" value={form.username} onChange={e=>set({...form,username:e.target.value.toLowerCase()})}/></label>
 <label>Profile photo<input type="file" accept="image/*" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 const i=new Image();i.src=URL.createObjectURL(f);lock(true)
 try{await i.decode();image(i);z(1);X(50);Y(50);err('')}catch{err('Try a JPEG or PNG photo.')}finally{URL.revokeObjectURL(i.src);lock(false)}
 }}/></label>
 {img&&<><canvas ref={canvas} width="384" height="384" style={{width:150,borderRadius:'50%',margin:'auto'}}/>
 <label>Zoom<input type="range" min="1" max="5" step=".01" value={zoom} onChange={e=>z(+e.target.value)}/></label>
 <label>Horizontal position<input type="range" value={x} onChange={e=>X(+e.target.value)}/></label>
 <label>Vertical position<input type="range" value={y} onChange={e=>Y(+e.target.value)}/></label></>}
 {(form.avatar||img)&&<button type="button" onClick={()=>{image(undefined);set({...form,avatar:''})}}>Remove photo</button>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy} className="primary">Save profile</button><button disabled={busy} type="button" className="secondary" onClick={()=>finish()}>Cancel</button></form></dialog>
}
type Member=Partial<Profile>&{email:string;id:string;joined:string;banned:boolean}
function Admin(){
 const [rows,list]=useState<Member[]>([]),[page,go]=useState(1),[busy,lock]=useState(false),[error,err]=useState('')
 async function run(action='list',m?:Member){
 if(m&&!confirm(action==='remove'?'Permanently delete '+m.email+' and their collection? This cannot be undone.':action+' '+m.email+'?'))return
 lock(true);err('')
 try{
 const call=async(body:object)=>{const r=await db.functions.invoke('flight-admin',{body});if(r.error)throw r.error;return r.data}
 if(m){const result=await call({action,id:m.id});if(result.warning)err(result.warning)}
 const data=await call({action:'list',page});list(data)
 }catch{err('Request failed. Refresh the list to check account status.')}finally{lock(false)}
 }
 useEffect(()=>{void run()},[page])
 return <main className="terminal"><small>OPERATIONS / ADMIN</small><h1>Members</h1>{error&&<p role="alert">{error}</p>}
 {rows.map(m=><div className="member" key={m.id}><div><strong>{m.display_name} {m.username&&'@'+m.username}</strong><p>{m.email}</p><small>Joined {new Date(m.joined).toLocaleDateString()} · {m.id===owner?'Owner':m.banned?'Banned':'Active'}</small></div>
 {m.id!==owner&&<><button className="secondary" disabled={busy} onClick={()=>run(m.banned?'unban':'ban',m)}>{m.banned?'Unban':'Ban'}</button><button disabled={busy} className="danger" onClick={()=>run('remove',m)}>Remove</button></>}</div>)}
 <button className="secondary" disabled={busy||page===1} onClick={()=>go(page-1)}>Previous</button> <button className="secondary" disabled={busy} onClick={()=>run()}>{busy?'Loading…':'Refresh'}</button> <button disabled={busy||rows.length<30} className="secondary" onClick={()=>go(page+1)}>Next</button></main>
}
const gates=[['Games',Gamepad2,'games'],['ScreenFile',Film,'screenfile'],['Journal',BookOpen,'blogs'],['Updates',Radio,'updates']] as const
export default function Dashboard({user,route}:{user:User;route:string}){
 const admin=user.id===owner
 const [profile,set]=useState<Profile>({display_name:String(user.user_metadata?.display_name||user.email?.split('@')[0]||'Player').slice(0,50),username:'',avatar:''}),[editing,edit]=useState(false),[counts,count]=useState<(number|null)[]>([]),[ready,loaded]=useState(false),[error,err]=useState('')
 const [light,toggle]=useState(document.documentElement.dataset.theme==='light'),[snow,weather]=useState(localStorage.getItem('savefile-holiday-effects')!=='off')
 useEffect(()=>{db.from('sf_profiles').select('*').eq('id',user.id).maybeSingle().then(({data,error})=>{if(error)return err(error.message);if(data)set(data);loaded(true)})},[user.id])
 useEffect(()=>{if(route==='#dashboard')Promise.all(['savefile_games','screenfile_titles','savefile_posts','savefile_updates'].map(async t=>(await db.from(t).select('id',{count:'exact',head:true})).count)).then(count)},[route])
 const avatar=profile.avatar?<img src={profile.avatar} alt=""/>:profile.display_name[0]
 return <div className="airport" data-room={route.split('/')[0].slice(1)}><div aria-hidden="true" className="scrollMeter"/>
 <header className="airnav"><a className="airbrand" href="#dashboard"><Plane fill="currentColor"/>SaveFile</a>
 <nav>{[['dashboard','Dashboard'],...gates.map(([n,,r])=>[r,n]),...(admin?[['admin','Admin']]:[])].map(([r,n])=><a key={r} aria-current={route.split('/')[0]==='#'+r?'page':undefined} href={'#'+r}>{n}</a>)}</nav>
 <button aria-label="Christmas snowfall" aria-pressed={snow} onClick={()=>{weather(!snow);localStorage.setItem('savefile-holiday-effects',snow?'off':'on')}}><Snowflake/></button>
 <button aria-label="Switch theme" onClick={()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;localStorage.setItem('savefile-theme',t);toggle(t==='light')}}>{light?<Moon/>:<Sun/>}</button>
 <a className="avi" href="#dashboard" aria-label="My profile">{avatar}</a><button aria-label="Sign out" onClick={()=>db.auth.signOut({scope:'local'})}><LogOut/></button></header>
 {snow&&<div className="flurry" aria-hidden="true"/>}
 {route.split('/')[0]==='#games'?<Library userId={user.id} email={user.email||''}/>:route.split('/')[0]==='#screenfile'?<Suspense fallback={<main className="terminal">Opening ScreenFile…</main>}><ScreenFile userId={user.id}/></Suspense>:(route==='#blogs'||route.startsWith('#blogs/'))?<main className="terminal"><Blogs userId={admin?user.id:undefined}/></main>:route==='#updates'?<main className="terminal"><Updates userId={admin?user.id:undefined}/></main>:admin&&route==='#admin'?<Admin/>:
 <main className="terminal">
 <div className="passport"><section><small>WINTER EDITION　 /　 SAVEFILE</small><h1>After hours</h1>
 <div className="passenger"><span className="avi">{avatar}</span><div><strong>{profile.display_name}</strong><p>{profile.username?'@'+profile.username:'Set your username'}</p></div><button disabled={!ready} onClick={()=>edit(true)}>Edit profile</button></div>{error&&<p>{error}</p>}</section>
 <aside><small>LIBRARY</small><b>{counts[0]??'—'} games</b><small>SCREENFILE</small><b>{counts[1]??'—'} titles</b><div className="barcode"/></aside></div>
 <Spotlight/><h2 className="board">Your space <small>❄　WINTER EDITION</small></h2>
 <div className="gates">{gates.map(([n,Icon,r],i)=><a href={'#'+r} key={r}><small>0{i+1}<ArrowUpRight/></small><Icon size={36}/><h2>{n}</h2><p>{counts[i]??'—'} {['games','movies & series','posts','updates'][i]}</p></a>)}</div>
 {editing&&<Editor id={user.id} profile={profile} finish={p=>{if(p)set(p);edit(false)}}/>}</main>}
 </div>
}
