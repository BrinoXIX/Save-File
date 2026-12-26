import {primeGames,clearGames,fetchGames} from './gameCache'
import {HomeBanner} from './BannerArt';

import {Dices,Users,LayoutGrid,MessagesSquare,Shield,Menu,X} from 'lucide-react'
import Circle,{Badge} from './Circle'
import {Passport,face} from './Passport'
import {HolidayLights,SantaSleigh,ChristmasScene} from './Holiday'
import {useVisits,Faces,disconnect} from './Club'
import Brand from './Brand'
import {Ideas} from './Discussion'
import {Stats} from './Archive'
import {Social,Inbox} from './Social'
import {Bell,Layers} from 'lucide-react'
import Spotlight from './Spotlight'
import {useState,useEffect,useRef} from 'react'
import type {User} from '@supabase/supabase-js'
import {Plane,LogOut,Sun,Moon,Gamepad2,Film,BookOpen,Radio,ArrowUpRight,Snowflake} from 'lucide-react'
import Library from './Library'
import {lazy,Suspense} from 'react'

import './discover.css'
import './watchNext.css'
import './edition4.css'
import {RewardPanel,useRewards} from './Rewards'
const Discover=lazy(()=>import('./Discover'))
const Operations=lazy(()=>import('./Operations'))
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
 return <dialog className="profileSheet" aria-labelledby="edit-title" ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)finish()}}><form className="identity" onSubmit={async e=>{
 e.preventDefault();if(!form.display_name.trim())return err('Enter a display name.');lock(true)
 const p={...form,display_name:form.display_name.trim(),avatar:img?canvas.current!.toDataURL('image/jpeg',.87):form.avatar}
 const {error}=await db.from('sf_profiles').upsert({...p,id})
 if(error){err(error.code==='23505'?'Username taken. Choose another.':error.message);lock(false)}else finish(p)
 }}>
<header><small>ACCOUNT　 /　 IDENTITY</small><h2 id="edit-title">Edit profile</h2></header>
<div className="twoPane"><section>{!img&&(form.avatar?<img src={form.avatar} alt="Profile preview"/>:<b>{form.display_name[0]?.toUpperCase()||'?'}</b>)}
 <label className="filePick">{img||form.avatar?"Change photo":"Upload photo"}<input disabled={busy} type="file" accept="image/*" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 const i=new Image();i.src=URL.createObjectURL(f);lock(true)
 try{await i.decode();image(i);z(1);X(50);Y(50);err('')}catch{err('Try a JPEG or PNG photo.')}finally{URL.revokeObjectURL(i.src);lock(false)}
 }}/></label>
 {img&&<><canvas aria-label="Profile preview" ref={canvas} width="384" height="384" style={{width:150,borderRadius:'50%',margin:'auto'}}/>
 <label>Zoom<input type="range" min="1" max="5" step=".01" value={zoom} onChange={e=>z(+e.target.value)}/></label>
 <label>Horizontal position<input type="range" value={x} onChange={e=>X(+e.target.value)}/></label>
 <label>Vertical position<input type="range" value={y} onChange={e=>Y(+e.target.value)}/></label></>}
 {(form.avatar||img)&&<button type="button" onClick={()=>{image(undefined);set({...form,avatar:''})}}>Remove photo</button>}
</section><div><h3>{form.display_name}</h3><p>@{form.username||'username'}</p> <label>Name<input required maxLength={50} value={form.display_name} onChange={e=>set({...form,display_name:e.target.value})}/></label>
 <label>Username<input required pattern="[a-z0-9_]{3,25}" title="3–25 letters, digits or underscores" value={form.username} onChange={e=>set({...form,username:e.target.value.toLowerCase()})}/></label>
<p>3–25 lowercase letters, numbers or underscores.</p><p>Your profile works across Games and ScreenFile. Manage public visibility in Community.</p></div></div><Faces disabled={busy} pick={avatar=>{image(undefined);set({...form,avatar});err('')}}/><footer> {error&&<p role="alert">{error}</p>}
 <button disabled={busy} className="primary">Save profile</button><button disabled={busy} type="button" className="secondary" onClick={()=>finish()}>Cancel</button></footer></form></dialog>
}
type Member=Partial<Profile>&{email:string;id:string;joined:string;banned:boolean}
function Admin(){
 const [term,search]=useState(''),[status,filter]=useState('All')
 const [rows,list]=useState<Member[]>([]),[page,go]=useState(1),[busy,lock]=useState(false),[error,err]=useState('')
 async function run(action='list',m?:Member){
 if(m&&!confirm(action==='remove'?'Permanently delete '+m.email+' and their collection? This cannot be undone.':action+' '+m.email+'?'))return
 lock(true);err('')
 try{
 const call=async(body:object)=>{const r=await db.functions.invoke('flight-admin',{body});if(r.error)throw r.error;return r.data}
 if(m){const result=await call({action,id:m.id});const logged=await db.from('sf_log').insert({action:action+' · '+m.id});if(result.warning||logged.error)err(result.warning||'Account changed but logging failed.')}
 const data:Member[]=await call({action:'list',page})
 const faces=await db.rpc('member_faces',{ids:data.map(m=>m.id)})
 if(faces.error)err('Profile photos unavailable. Refresh to retry.')
 list(data.map(m=>({...m,...faces.data?.find((p:Member)=>p.id===m.id)})))
 }catch{err('Request failed. Refresh the list to check account status.')}finally{lock(false)}
 }
 useEffect(()=>{void run()},[page])
 return <main className="members"><div className="refine"><input placeholder="Search this page" aria-label="Search members" value={term} onChange={e=>search(e.target.value)}/><select aria-label="Member status" onChange={e=>filter(e.target.value)}><option>All</option><option>Active</option><option>Banned</option></select></div>{error&&<p role="alert">{error}</p>}
 {rows.filter(m=>(m.email||"").toLowerCase().includes(term.toLowerCase())&&(status==="All"||m.banned===(status==="Banned"))).map(m=><div className="member" key={m.id}><span className="memberFace">{m.avatar?<img alt="" loading="lazy" src={m.avatar}/>:<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><circle cx="16" cy="10" r="6"/><path d="M4 28Q4 17 16 17T28 28Z"/></svg>}</span><div><strong><Badge id={m.id}/>{m.display_name} {m.username&&'@'+m.username}</strong><p>{m.email}</p><small>Joined {new Date(m.joined).toLocaleDateString()} · {m.id===owner?'Owner':m.banned?'Banned':'Active'}</small></div>
 {m.id!==owner&&<><button className="secondary" disabled={busy} onClick={()=>run(m.banned?'unban':'ban',m)}>{m.banned?'Unban':'Ban'}</button><button disabled={busy} className="danger" onClick={()=>run('remove',m)}>Remove</button></>}</div>)}
 <button className="secondary" disabled={busy||page===1} onClick={()=>go(page-1)}>Previous</button> <button className="secondary" disabled={busy} onClick={()=>run()}>{busy?'Loading…':'Refresh'}</button> <button disabled={busy||rows.length<30} className="secondary" onClick={()=>go(page+1)}>Next</button></main>
}
const gates=[['Games',Gamepad2,'games'],['ScreenFile',Film,'screenfile'],['Journal',BookOpen,'blogs'],['Updates',Radio,'updates']] as const
export default function Dashboard({user,route}:{user:User;route:string}){
 if(!['#friends','#passport','#discover','#games','#screenfile','#blogs','#updates','#community','#admin','#inbox','#player','#dashboard','#suggestions'].includes(route.split(/[/?]/)[0])||(route==='#admin'&&user.id!==owner))route='#dashboard'
 useEffect(()=>{primeGames(user.id,user.user_metadata?.savefile_banner);return ()=>clearGames(user.id)},[user.id])
 const [menu,expand]=useState(false)
 useEffect(()=>{expand(false)},[route])
 const admin=user.id===owner, {days,award,dismiss}=useVisits()
 const rewards=useRewards(days,route)
 const [effect,equip]=useState(0)
 useEffect(()=>{db.rpc('motion_avatar').then(r=>equip(r.data||0))},[])
 const [profile,set]=useState<Profile>({display_name:String(user.user_metadata?.display_name||user.email?.split('@')[0]||'Player').slice(0,50),username:'',avatar:''}),[editing,edit]=useState(false),[counts,count]=useState<(number|null)[]>([]),[ready,loaded]=useState(false),[error,err]=useState('')
 const [light,toggle]=useState(document.documentElement.dataset.theme==='light'),[snow,weather]=useState(localStorage.getItem('savefile-holiday-effects')!=='off')
 useEffect(()=>{db.from('sf_profiles').select('*').eq('id',user.id).maybeSingle().then(async({data,error})=>{
 if(error)return err(error.message)
 const username=user.user_metadata?.username
 if(data)set(data)
 else if(typeof username==='string'&&/^[a-z0-9_]{3,25}$/.test(username)){
 const first={...profile,username}
 const result=await db.from('sf_profiles').insert({...first,id:user.id})
 if(!result.error)set(first)
 else {
 const existing=await db.from('sf_profiles').select('*').eq('id',user.id).maybeSingle()
 if(existing.data)set(existing.data)
 else {err(result.error.code==='23505'?'Username taken. Choose another in Edit profile.':'Finish setting up your profile.');edit(true)}
 }
 }
 loaded(true)})},[user.id])
 useEffect(()=>{if(route==='#dashboard')Promise.all(['savefile_games','screenfile_titles','savefile_posts','savefile_updates'].map(async t=>(await db.from(t).select('id',{count:'exact',head:true})).count)).then(count)},[route])
 const avatar=effect?<span className={'floatFace motion'+effect}><img src={face(effect)} alt=""/></span>:profile.avatar?<img src={profile.avatar} alt=""/>:profile.display_name[0]
 return <div className="airport" data-frame={days<20?0:(Math.floor(days/20)-1)%6+1} data-room={route.split(/[/?]/)[0].slice(1)}><div aria-hidden="true" className="scrollMeter"/>
 <header className="airnav"><a className="airbrand" href="#dashboard"><Brand screen={route.startsWith("#screenfile")}/></a>
 <button className="showNav" aria-label="Menu" aria-expanded={menu} aria-controls="destinations" onClick={()=>expand(!menu)}>{menu?<X/>:<Menu/>}</button>
 <nav id="destinations" data-open={menu} aria-label="Main">{([['Dashboard',LayoutGrid,'dashboard'],['Community',MessagesSquare,'community'],['Friends',Users,'friends'],gates[0],['Discover',Dices,'discover'],gates[1],gates[2],gates[3],['Admin',Shield,'admin']] as const).map(([n,I,r])=>r==='admin'&&!admin?null:<a key={r} onClick={()=>expand(false)} aria-current={(route==='#screenfile/discover'?r==='discover':route.split(/[/?]/)[0]==='#'+r)?'page':undefined} href={r==='discover'&&route.startsWith('#screenfile')?'#screenfile/discover':'#'+r}><I size={17}/>{n}</a>)}</nav>
 <button aria-label="Christmas snowfall" aria-pressed={snow} onClick={()=>{weather(!snow);localStorage.setItem('savefile-holiday-effects',snow?'off':'on')}}><Snowflake/></button>
 <button aria-label="Switch theme" onClick={()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;localStorage.setItem('savefile-theme',t);toggle(t==='light')}}>{light?<Moon/>:<Sun/>}</button>
 <a href="#inbox" aria-label="Notifications"><Bell size={19}/></a><a className="avi" href="#dashboard" aria-label="My profile">{avatar}</a><button aria-label="Sign out" onClick={async()=>{await disconnect().catch(()=>{});await db.auth.signOut({scope:'local'})}}><LogOut/></button></header>
 {snow&&<><div className="flurry" aria-hidden="true"/><div className="festoon" aria-hidden="true"><HolidayLights/></div></>}
 {award!==null&&<button role="status" className="award" onClick={dismiss}><b>{award?'+'+award+' XP':'Daily XP collected'}　×</b><span>{days} active days{rewards.data?` · ${rewards.xp} XP total`:""}</span></button>}
 {
 route==='#discover'?<Suspense fallback={<main className="terminal">Opening Discover…</main>}><Discover key={user.id} uid={user.id}/></Suspense>:route.split(/[/?]/)[0]==='#games'?<Suspense fallback={null}><Library banner={user.user_metadata?.savefile_banner} userId={user.id} email={user.email||''}/></Suspense>:route.split(/[/?]/)[0]==='#screenfile'?<Suspense fallback={null}><ScreenFile userId={user.id}/></Suspense>:(route==='#blogs'||route.startsWith('#blogs/'))?<main className="terminal"><Blogs viewer={user.id} userId={admin?user.id:undefined}/></main>:route==='#updates'?<main className="terminal"><Updates userId={admin?user.id:undefined}/></main>:admin&&route==='#admin'?<Suspense fallback={null}><Operations members={<Admin/>}/></Suspense>:route==='#friends'?<Circle uid={user.id}/>:route.split('/')[0]==='#passport'?<Passport uid={user.id} name={profile.display_name} handle={profile.username} photo={profile.avatar} days={days} xp={rewards.xp} effect={effect} equip={equip}/>:route==='#suggestions'?<main className="terminal"><a href="#community">← Community</a><Ideas/></main>:route==='#inbox'?<Inbox uid={user.id}/>:route==='#community'||route.startsWith('#player/')?<Social key={route} uid={user.id} player={route.split('/')[1]}/>:
 <main className="terminal homeDesk">
 <HomeBanner key={user.id}><section><small>SAVEFILE　 /　 PLAYER HUB</small><h1>Welcome back, {profile.display_name}</h1><div className="passenger"><span className="avi">{avatar}</span><div><strong>{admin?<Badge id={user.id}/>:"Member"}</strong><p>{profile.username?'@'+profile.username:'Set your username'}</p></div><button disabled={!ready} onClick={()=>edit(true)}>Edit profile</button></div>{error&&<p>{error}</p>}</section>
 <a className="passLink" href="#passport">Passport ↗</a></HomeBanner>
 <RewardPanel days={days} rewards={rewards}/>
 <div className="deskLinks">{gates.map(([n,I,r],i)=><section key={r}><a href={'#'+r}><I/><strong>{n}</strong><span>{counts[i]??'—'} {['games','titles','posts','updates'][i]}</span><ArrowUpRight/></a>{i<2&&<a className="deskDraw" href={i?'#screenfile/discover':'#discover'}><Dices size={18}/>What should I {i?'watch':'play'} next?</a>}</section>)}</div>
 <details className="deskPanel"><summary>Friends &amp; requests</summary>
 <Circle uid={user.id} compact/></details>
 <details className="deskPanel"><summary>Activity &amp; statistics</summary><Spotlight/><Stats uid={user.id}/></details>
 <details className="deskPanel"><summary>Account &amp; settings</summary>
 <div className="refine"><a className="primary" href="#passport">SaveFile Passport ↗</a><a href="#community">Public profile</a><a href="#suggestions">Suggestions</a><a href="#inbox">Notifications</a><button onClick={async()=>{if(user.email&&confirm('Send a password reset link to your account email?')){const {error}=await db.auth.resetPasswordForEmail(user.email,{redirectTo:location.origin});err(error?.message||'Check your inbox.')}}}>Reset password</button></div></details>{editing&&<Editor id={user.id} profile={profile} finish={p=>{if(p){set(p);if(effect&&p.avatar!==profile.avatar)void db.rpc('motion_avatar',{choice:0}).then(r=>{if(!r.error)equip(0);else err("Photo saved. Switch to Original in Passport to display it.")})}edit(false)}}/>}</main>}

 <footer className="endmark"><a href="#dashboard"><Brand screen={route.startsWith("#screenfile")}/></a><span>© {new Date().getFullYear()} SaveFile. All rights reserved.</span><span>Games by <a href="https://rawg.io">RAWG</a>　 ·　 Film & TV by <a href="https://www.themoviedb.org">TMDB</a></span><a href="#blogs">Journal</a><a href="#updates">Updates</a><button onClick={()=>window.scrollTo(0,0)}>Back to top ↑</button>{route.startsWith("#screenfile")&&<small>This product uses the TMDB API but is not endorsed or certified by TMDB.</small>}</footer>
 </div>
}
