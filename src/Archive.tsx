import {useState,useEffect} from 'react'
import {ArrowUpRight,ArrowLeft,ArrowRight,Bookmark,Check,Star,Shuffle} from 'lucide-react'
import {supabase} from './supabase'
import {appFetch} from './data'
const db=supabase!
export type Game={id:string;title:string;poster:string;status:string;genre:string;rating:number|null;review?:string;shelf?:string;platform?:string;notes?:string;favorite?:boolean}
type Row=Record<string,any>
export const searchGame=(name:string)=>'#games?find='+encodeURIComponent(name)
export function useRows(table:string,order='created_at',fields='*',owner?:string){
 const [rows,set]=useState<Row[]>([]),[error,err]=useState(''),[loading,wait]=useState(true),[n,reload]=useState(0)
 useEffect(()=>{
 let alive=true
 async function fetchAll(){
 const all:Row[]=[]
 for(let i=0;;i+=100){
 let q=db.from(table).select(fields).order(order,{ascending:false})
 if(owner)q=q.eq('user_id',owner)
 if(table==='sf_marks')q=q.order('actor').order('kind');else if(order!=='id'&&table!=='sf_links'&&table!=='sf_tracks')q=q.order('id')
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
 },[table,n,fields,order,owner])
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
import {fetchGames} from './gameCache'
export function Stats({uid}:{uid:string}){
 const logs=useRows('sf_events')
 const [games,setGames]=useState<Game[]>([]),[pending,wait]=useState(true),[failure,fail]=useState(''),year=new Date().getFullYear()
 useEffect(()=>{let live=true;fetchGames(uid).then(g=>{if(live)setGames(g)}).catch(e=>{if(live)fail(e.message)}).finally(()=>{if(live)wait(false)});return()=>{live=false}},[uid])
 const events=logs.rows.filter(e=>new Date(e.created_at).getFullYear()===year),played=Array.from(new Set(events.map(e=>e.game))).map(id=>games.find(g=>g.id===id)).filter(Boolean) as Game[]
 const completed=games.filter(g=>g.status==='completed')
 if(pending||logs.loading||failure||logs.error)return <Loading error={failure||logs.error}/>
 return <>
 <Heading tag="Archive at a glance" title="Your games" href="#games"/>
 <Metrics items={{Library:games.length,Backlog:games.filter(g=>g.status==="backlog").length,Completed:completed.length,Favourites:games.filter(g=>g.favorite).length}}/>
 <div className="refine">{['completed','backlog','wishlist','hold'].map(s=><a key={s} href={'#games?status='+s}>{s==='hold'?'On hold':s} · {games.filter(g=>g.status===s).length}</a>)}
 {!!games.length&&<button onClick={()=>location.hash='games/'+games[Math.floor(Math.random()*games.length)].id}><Shuffle size={16}/> Pick a game</button>}</div>
 <div className="refine">{Array.from(new Set(games.map(g=>g.shelf).filter(Boolean))).map(s=><a key={s} href={'#games?shelf='+encodeURIComponent(s!)}>{s}</a>)}</div>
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
 const labels=[game.favorite && '♥ Favourite',game.shelf,game.platform].filter(Boolean)
 return <div className="gameActions">
   {!!labels.length&&<small>{labels.join(' · ')}</small>}
   <div className="refine">
     <button disabled={busy} onClick={log}>Log play</button>
     <a href="#profile">Publish to profile</a>
   </div>
   {info&&<p role="status">{info}</p>}
 </div>
}
