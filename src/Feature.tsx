import {Extras,Game} from './Archive'
import {useEffect,useState,useRef} from 'react'
import {ChevronLeft,ChevronRight,X,Star,ImagePlus,Pencil,Expand,Trash2} from 'lucide-react'
import {supabase} from './supabase'

type Entry={id:string;status:string;title:string;poster:string;rating:number|null;release:string;review?:string;synopsis:string;genre?:string;developer?:string;rawgId?:number;tmdb_id?:number|null;kind?:string;backdrop?:string;genres?:string;season?:number;episode?:number;credits?:string;logo?:string}
type Shot={image:string;slot?:number;id?:string}
const db=supabase!
export function visit(group:string,id:string){
 if(location.hash==='#'+group)sessionStorage.setItem('return-'+group,String(scrollY))
 location.hash=group+'/'+id
}
export function useRestore(group:string){
 const detail=location.hash.startsWith('#'+group+'/')
 const prior=useRef(detail)
 useEffect(()=>{
 const restore=prior.current&&!detail;prior.current=detail
 if(restore){const frame=requestAnimationFrame(()=>window.scrollTo({top:Number(sessionStorage.getItem('return-'+group)),behavior:'instant'}));return()=>cancelAnimationFrame(frame)}
 },[detail,group])
}
async function resize(file:File){
 if(!file.type.startsWith('image/')||file.size>25000000)throw Error('Choose an image smaller than 25 MB.')
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 const canvas=document.createElement('canvas')
 for(const limit of [1920,1440,1024]){
 const scale=Math.min(1,limit/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
 const data=canvas.toDataURL('image/jpeg',.84)
 if(data.length<850000&&data.startsWith('data:image/jpeg'))return data
 }
 throw Error('Try a smaller image.')
 }finally{URL.revokeObjectURL(url)}
}
export default function Feature({entry:e,status,edit,others,remove}:{entry:Entry;status:string;edit:()=>void;others:Entry[];remove?:()=>void}){
 const film=!!e.kind,group=film?'screenfile':'games',key=film?'film':'game',sample=e.id.startsWith('sample')
 const [mine,setMine]=useState<Shot[]>([]),[catalog,setCatalog]=useState<Shot[]>([]),[active,show]=useState<Shot>(),[note,message]=useState(''),[busy,lock]=useState(false),[pending,wait]=useState(true),[failed,fail]=useState(''),[landscape,ready]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const shots=[...mine,...catalog],index=shots.findIndex(s=>s.image===active?.image)
 const cover=e.backdrop||catalog[0]?.image||e.poster?.replace('library_600x900_2x.jpg','library_hero.jpg')
 const source=cover===failed?e.poster:cover
 const compact=!source||landscape!==source
 useEffect(()=>{
 const signal=new AbortController()
 const refresh=async()=>{
 if(sample)return
 const {data,error}=await db.from('sf_captures').select('id,slot,image').eq(key,e.id).order('slot').abortSignal(signal.signal)
 if(signal.signal.aborted)return
 if(error)message('Unable to load private captures. Reopen this title to retry.')
 else setMine(data||[])
 }
 void refresh()
 window.addEventListener('focus',refresh)
 async function browse(){
 const path=e.rawgId?'/api/rawg?id='+e.rawgId+'&screenshots=1':e.tmdb_id?'/api/tmdb?type='+e.kind+'&id='+e.tmdb_id+'&stills=1':''
 if(!path)return
 const {data:{session}}=await db.auth.getSession()
 if(!session)return
 const r=await fetch(path,{signal:signal.signal,headers:{Authorization:'Bearer '+session.access_token}})
 if(!r.ok)throw Error()
 const data=await r.json()
 const urls:string[]=film?(data.images?.backdrops||[]).map((s:any)=>'https://image.tmdb.org/t/p/w1280'+s.file_path):(data.results||[]).map((s:any)=>s.image)
 setCatalog(urls.filter(u=>/^https:\/\//.test(u)).slice(0,10).map(image=>({image})))
 }
 browse().catch(()=>{if(!signal.signal.aborted)message('Catalog images unavailable. You can still upload your own captures.')}).finally(()=>wait(false))
 return()=>{signal.abort();window.removeEventListener('focus',refresh)}
 },[e.id,e.rawgId,e.tmdb_id,e.kind])
 async function upload(file:File){
 lock(true);message('')
 try{
 const slot=[1,2,3,4,5,6].find(s=>!mine.some(i=>i.slot===s))
 if(!slot)return
 const image=await resize(file)
 const {data,error}=await db.from('sf_captures').insert({[key]:e.id,slot,image}).select('id,slot').single()
 if(error)throw Error('Could not save. Reopen this title and try again.')
 setMine(old=>[...old,{...data,image}].sort((a,b)=>a.slot!-b.slot!))
 }catch(error){message(error instanceof Error?error.message:'Unable to import this image.')}finally{lock(false)}
 }
 async function erase(){
 if(!active?.id||!confirm('Delete this screenshot on all your devices?'))return
 lock(true)
 const {error}=await db.from('sf_captures').delete().eq('id',active.id)
 if(error)message('Could not delete screenshot.')
 else setMine(old=>old.filter(s=>s.id!==active.id))
 dialog.current?.close();lock(false)
 }
 function next(n:number){if(!busy&&shots.length)show(shots[(index+n+shots.length)%shots.length])}
 return <main className="focusView">
 <section className={compact?"panorama portraitScene":"panorama"}>
 {source&&source!==failed&&<img key={source} className="scene" src={source} alt="" onLoad={({currentTarget:img})=>ready(img.naturalWidth>=img.naturalHeight*1.28?source:'')} onError={()=>fail(source)}/>}
 <a className="goBack" href={'#'+group}><ChevronLeft size={18}/>{film?'ScreenFile':'Game library'}</a>
 <div className="focusName"><small>{film?e.kind==='tv'?'SERIES':'FILM':'GAME'}　 /　 {status}</small>
 <h1>{e.title}</h1>
 <div className="credits"><b><Star size={17} fill="currentColor"/> {e.rating==null?'Unrated':e.rating+' / 10'}</b>{e.release?.slice(0,4)}<span>{e.genre||e.genres}</span></div>
 <div className="focusActions"><button onClick={edit}><Pencil size={17}/>{sample?'Save to library':film?'Edit title':'Edit game'}</button><button onClick={()=>document.getElementById('frames')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>Screenshots</button></div>
 </div></section>
 <div className="wide">
 <section className="facts"><div><small>{film?'Collection':'Developer'}</small>{film?e.kind==='tv'?'Series':'Movies':e.developer||'Unknown'}</div><div><small>Released</small>{e.release||'Unknown'}</div><div><small>{e.kind==='tv'?'Progress':'Status'}</small>{e.kind==='tv'?'Season '+e.season+' · Episode '+e.episode:status}</div></section>
 <details className="overview"><summary>About the {film?e.kind==='tv'?'series':'movie':'game'}</summary><p>{e.synopsis||'No synopsis added.'}</p>{e.credits&&<p>Cast · {e.credits}</p>}</details>
 <section className="myTake"><h2>My review</h2><p>{e.review||'No review yet.'}</p><button onClick={edit}>{e.review?'Edit review':'Write a review'}</button></section>
 {!film&&!sample&&<Extras game={e as Game}/>}<section id="frames"><div className="frameTop"><h2>Screenshots</h2>{!sample&&<label><ImagePlus size={18}/>{busy?'Saving…':mine.length===6?'6 / 6 saved':'Upload · '+mine.length+'/6'}<input type="file" accept="image/*" disabled={busy||mine.length===6} onChange={ev=>{const f=ev.target.files?.[0];if(f)void upload(f);ev.target.value=''}}/></label>}</div>
 <p role="status">{note||(!shots.length?(pending?'Loading gallery…':sample?'Save this game to upload screenshots.':'No screenshots yet.'):'')}{!sample&&' Your uploads are private.'}</p>
 <div className="frameRail">{shots.map((s,i)=><button key={s.id||s.image} aria-label={'Expand screenshot '+(i+1)} onClick={()=>{show(s);dialog.current?.showModal()}}><img loading="lazy" src={s.image} alt=""/><span>{s.id?'Mine':film?'TMDB':'RAWG'} <Expand size={15}/></span></button>)}</div></section>
 {!!others.length&&<section><h2>More from your library</h2><div className="nextRail">{others.slice(0,8).map(o=><button key={o.id} onClick={()=>visit(group,o.id)}><img loading="lazy" src={o.poster||'/favicon.svg'} alt=""/>{o.title}</button>)}</div></section>}
 {remove&&<button className="sf-text-button" onClick={remove}>Remove from collection</button>}
 <footer>{film?'Images and metadata by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.':'Game images by RAWG'}</footer></div>
 <dialog className="viewer" ref={dialog} onClose={()=>show(undefined)} onKeyDown={ev=>{if(ev.key==='ArrowRight')next(1);if(ev.key==='ArrowLeft')next(-1)}}>
 {active&&<><img src={active.image} alt={e.title+' screenshot'}/><div><button aria-label="Previous image" onClick={()=>next(-1)}><ChevronLeft/></button>{index+1} / {shots.length}<button aria-label="Next image" onClick={()=>next(1)}><ChevronRight/></button>{active.id&&<button disabled={busy} aria-label="Delete screenshot" onClick={erase}><Trash2/></button>}<button aria-label="Close gallery" onClick={()=>dialog.current?.close()}><X/></button></div></>}
 </dialog></main>
}
