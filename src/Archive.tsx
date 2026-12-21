import {useState,useEffect} from 'react'
import {ArrowUpRight,ArrowLeft,ArrowRight,Bookmark,Check,Star,Shuffle} from 'lucide-react'
import {supabase} from './supabase'
import {appFetch} from './data'
const db=supabase!
export type Game={id:string;title:string;poster:string;status:string;genre:string;rating:number|null;review?:string;shelf?:string;platform?:string;notes?:string;favorite?:boolean}
type Row=Record<string,any>
export const searchGame=(name:string)=>'#games?find='+encodeURIComponent(name)
export function useRows(table:string,order='created_at',fields='*'){
 const [rows,set]=useState<Row[]>([]),[error,err]=useState(''),[loading,wait]=useState(true),[n,reload]=useState(0)
 useEffect(()=>{
 let alive=true
 async function fetchAll(){
 const all:Row[]=[]
 for(let i=0;;i+=100){
 let q=db.from(table).select(fields).order(order,{ascending:false})
 if(order!=='id'&&table!=='sf_links')q=q.order('id')
 const {data,error}=await q.range(i,i+99)
 if(!alive)return
 if(error){err(error.message);wait(false);return}
 all.push(...(data as unknown as Row[]))
 if(!data||data.length<100)break
 }
 set(all);err('');wait(false)
 }
 void fetchAll()
 return()=>{alive=false}
 },[table,n,fields,order])
 return {rows,error,loading,refresh:()=>reload(x=>x+1)}
}
export function Loading({error}:{error:string}){return error?<p role="alert">{error}</p>:<div className="sketch" role="status">Opening archive…</div>}
export function Heading({tag,title,href}:{tag:string;title:string;href?:string}){
 return <header className="spread"><div><small>{tag}</small><h2>{title}</h2></div>{href&&<a href={href}>View all <ArrowUpRight size={16}/></a>}</header>
}
export function Strip({games}:{games:Row[]}){
 return <div className="strip">{games.map(g=><a key={g.id} href={g.href||'#games/'+g.id}><img alt="" src={g.poster||'/favicon.svg'} loading="lazy"/><b>{g.title}</b><span>{g.subtitle||g.genre?.split(',')[0]}</span></a>)}</div>
}
export function Bars({values}:{values:{label:string;count:number}[]}){
 const max=Math.max(1,...values.map(v=>v.count))
 return <div className="histogram">{values.map((v,i)=><div key={i}><b>{v.count}</b><i style={{height:Math.max(1,v.count*96/max),animationDelay:i*35+'ms'}}/><span>{v.label}</span></div>)}</div>
}
export function Metrics({items}:{items:Record<string,number>}){
 return <div className="metrics">{Object.entries(items).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
}
export function Stats(){
 const library=useRows('savefile_games','updated_at','id,data,updated_at'),logs=useRows('sf_events')
 const games:Game[]=library.rows.map(g=>g.data),[year,change]=useState(new Date().getFullYear())
 const events=logs.rows.filter(e=>new Date(e.created_at).getFullYear()===year),played=Array.from(new Set(events.map(e=>e.game))).map(id=>games.find(g=>g.id===id)).filter(Boolean) as Game[]
 const current=games.filter(g=>g.status==='playing'),completed=games.filter(g=>g.status==='completed'),months=Array.from({length:12},(_,m)=>({label:new Date(year,m).toLocaleString('en',{month:'short'}),count:events.filter(e=>new Date(e.created_at).getMonth()===m).length}))
 if(library.loading||logs.loading||library.error||logs.error)return <Loading error={library.error||logs.error}/>
 return <>
 <Heading tag="Archive at a glance" title="Your games" href="#games"/>
 <Metrics items={{Library:games.length,Playing:current.length,Completed:completed.length,Favourites:games.filter(g=>g.favorite).length}}/>
 <div className="refine">{['completed','backlog','wishlist','hold'].map(s=><a key={s} href={'#games?status='+s}>{s==='hold'?'On hold':s} · {games.filter(g=>g.status===s).length}</a>)}
 {!!games.length&&<button onClick={()=>location.hash='games/'+games[Math.floor(Math.random()*games.length)].id}><Shuffle size={16}/> Pick a game</button>}</div>
 <div className="refine">{Array.from(new Set(games.map(g=>g.shelf).filter(Boolean))).map(s=><a key={s} href={'#games?shelf='+encodeURIComponent(s!)}>{s}</a>)}</div>
 {!!current.length&&<><Heading tag="Continue" title="Currently playing"/><Strip games={current}/></>}
 <Heading tag="Annual recap" title={'SaveFile Wrapped '+year}/>
 <select aria-label="Recap year" value={year} onChange={e=>change(+e.target.value)}>{Array.from(new Set([new Date().getFullYear(),...logs.rows.map(e=>new Date(e.created_at).getFullYear())])).map(y=><option key={y}>{y}</option>)}</select>
 <p>{events.length} logged plays across {played.length} games. Use Log play on a game page to record a session.</p>
 <Bars values={months}/>
 {played.length>0&&<><h3>Most played · {[...played].sort((a,b)=>events.filter(e=>e.game===b.id).length-events.filter(e=>e.game===a.id).length)[0].title}</h3><Heading tag="Play history" title="Recently played"/><Strip games={played.map(g=>({...g,subtitle:new Date(events.find(e=>e.game===g.id)!.created_at).toLocaleDateString()}))}/></>}
 <Heading tag="Milestones" title="Badges"/>
 <div className="refine">{[[games.length>0,'First game'],[completed.length>=10,'Ten finishes'],[played.length>=3,'Three games this year']].map(([earned,name])=><span className={earned?'earned':''} key={String(name)}>{earned?'◆ Earned':'◇ Locked'} · {name}</span>)}</div>

 </>
}
export function Extras({game}:{game:Game}){
 const [info,note]=useState(''),[busy,lock]=useState(false)
 async function log(){
 lock(true)
 const {error}=await db.from('sf_events').insert({game:game.id})
 note(error?error.message:'Play recorded in your history.');lock(false)
 }
 return <section className="myTake"><small>{game.favorite?'♥ Favourite　':' '}{game.shelf}　{game.platform}</small><h2>Private notes</h2><p>{game.notes||'Use Edit game to add your notes.'}</p><div className="refine"><button disabled={busy} onClick={log}>Log play</button><a href="#community">Publish to profile</a></div><p role="status">{info}</p></section>
}
