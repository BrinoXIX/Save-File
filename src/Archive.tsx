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
export function Reviews({entries}:{entries:Row[]}){
 return <div className="miniGrid">{entries.map(e=><a key={e.id} href={e.href||'#games/'+e.id}><small>{e.rating!=null?'★ '+e.rating+' / 10':'Review'}</small><h3>{e.title}</h3><p>{e.review}</p></a>)}</div>
}
export function Home(){
 const cat=useRows('sf_catalog','title'),games=useRows('savefile_games','updated_at','id,data,added_at,updated_at'),news=useRows('savefile_posts','created_at','id,image,title,created_at,published'),entries=useRows('sf_entries'),rules=useRows('sf_rules','id')
 const [index,pick]=useState(0),[trending,set]=useState<Row[]>([]),[issue,err]=useState('')
 useEffect(()=>{const c=new AbortController();appFetch('/api/rawg?trending=1',{signal:c.signal}).then(async r=>{
 if(!r.ok)throw Error()
 const d=await r.json();if(!d.results?.length)err('No new releases in this window.');set((d.results||[]).map((g:Row)=>({id:g.id,title:g.name,poster:g.background_image,subtitle:g.released,href:searchGame(g.name)})))
 }).catch(()=>{if(!c.signal.aborted)err('Trending games are unavailable right now.')});return()=>c.abort()},[])
 const own=games.rows.map(x=>x.data as Game),featured=cat.rows.filter(g=>g.featured),f=featured[index%featured.length]
 const destination=(title:string)=>{const g=own.find(x=>x.title.toLowerCase()===title.toLowerCase());return g?'#games/'+g.id:searchGame(title)}
 const shelves=new Map<string,Row[]>()
 for(const g of entries.rows)if(g.shelf){const k=g.author+g.shelf;shelves.set(k,[...(shelves.get(k)||[]),g])}
 const latest=games.rows.filter(g=>g.added_at).sort((a,b)=>b.added_at.localeCompare(a.added_at))
 const stories=news.rows.filter(n=>n.published).slice(0,3)
 return <main className="edition">
 {cat.loading||cat.error?<Loading error={cat.error}/>:f?<section className="coverStory">
 <img key={f.art} alt="" src={f.art} fetchPriority="high" onError={e=>{e.currentTarget.style.display="none"}}/>
 <div key={f.id} className="coverText"><small>◆　{rules.rows[0]?.headline||'Spotlight'}</small><h1>{f.title}</h1><b>{f.genre}</b><p>{f.description}</p>
 <a className="ember" href={destination(f.title)}>{destination(f.title).startsWith('#games/')?'View game':'Find in RAWG'} <ArrowUpRight/></a> <a className="quiet" href="#games">My library</a></div>
 {featured.length>1&&<div className="indices"><button aria-label="Previous feature" onClick={()=>pick((index+featured.length-1)%featured.length)}><ArrowLeft/></button><span>0{index+1}　/　{featured.length}</span><button aria-label="Next feature" onClick={()=>pick((index+1)%featured.length)}><ArrowRight/></button></div>}</section>:<a className="ember" href="#games">Explore your games</a>}
 <div className="folio">
 <Heading tag="01　/　RAWG • Most added releases of the past 90 days" title="Trending games"/>
 {issue?<p>{issue}</p>:trending.length?<Strip games={trending.map(g=>({...g,href:destination(g.title)}))}/>:<Loading error=""/>}
 <Heading tag="02　/　Your archive" title={latest.length?'Recently added':'Recently updated'} href="#games"/>
 {games.error?<Loading error={games.error}/>:own.length?<Strip games={(latest.length?latest:games.rows).slice(0,10).map(g=>g.data)}/>:<a href="#games">Start your collection →</a>}
 <Heading tag="03　/　The journal" title="News & features" href="#blogs"/>
 <div className="stories">{stories.map(n=><a href={'#blogs/'+n.id} key={n.id}>{n.image&&<img loading="lazy" alt="" src={n.image}/>}<small>{new Date(n.created_at).toLocaleDateString()}</small><h3>{n.title}</h3></a>)}</div>
 {!stories.length&&<a href="#updates">Read platform updates →</a>}
 <Heading tag="04　/　Members • Largest published shelves" title="Popular collections" href="#community"/>
 <Strip games={[...shelves.values()].sort((a,b)=>b.length-a.length).slice(0,8).map(a=>({...a[0],title:a[0].shelf,subtitle:a.length+' titles',href:'#player/'+a[0].author+'?shelf='+encodeURIComponent(a[0].shelf)}))}/>
 {!shelves.size&&<a href="#community">Publish the first collection →</a>}
 <Heading tag="05　/　Community" title="Featured reviews" href="#community"/>
 <Reviews entries={entries.rows.filter(g=>g.review).sort((a,b)=>b.rating-a.rating).slice(0,3).map(e=>({...e,href:'#player/'+e.author}))}/>
 {!entries.rows.some(e=>e.review)&&<p>Public reviews will appear here.</p>}
 <Heading tag="06　/　Selections" title="The catalogue"/>
 <Strip games={cat.rows.map(g=>({...g,href:destination(g.title)}))}/>
 </div></main>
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
 const current=games.filter(g=>g.status==='playing'),reviews=games.filter(g=>g.review),completed=games.filter(g=>g.status==='completed'),months=Array.from({length:12},(_,m)=>({label:new Date(year,m).toLocaleString('en',{month:'short'}),count:events.filter(e=>new Date(e.created_at).getMonth()===m).length}))
 if(library.loading||logs.loading||library.error||logs.error)return <Loading error={library.error||logs.error}/>
 return <>
 <Heading tag="Archive at a glance" title="Your games" href="#games"/>
 <Metrics items={{Library:games.length,Playing:current.length,Completed:completed.length,Reviews:reviews.length}}/>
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
 <div className="refine">{[[games.length>0,'First game'],[completed.length>=10,'Ten finishes'],[reviews.length>0,'Reviewer'],[played.length>=3,'Three games this year']].map(([earned,name])=><span className={earned?'earned':''} key={String(name)}>{earned?'◆ Earned':'◇ Locked'} · {name}</span>)}</div>
 {!!reviews.length&&<><Heading tag="Personal" title="Your reviews"/><Reviews entries={reviews}/></>}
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
