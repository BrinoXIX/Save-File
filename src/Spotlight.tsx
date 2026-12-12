import {useState,useEffect} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react'
import {supabase} from './supabase'
import {visit} from './Feature'

type Pick={id:string;title:string;poster:string;backdrop?:string;release?:string;group:string}
export default function Spotlight(){
 const [titles,set]=useState<Pick[]>([]),[index,select]=useState(0)
 useEffect(()=>{
 let alive=true
 Promise.all([
 supabase!.from('savefile_games').select('id,data,updated_at').order('updated_at',{ascending:false}).limit(7),
 supabase!.from('screenfile_titles').select('id,title,poster,backdrop,release,updated_at').order('updated_at',{ascending:false}).limit(7)
 ]).then(([games,films])=>{
 if(alive)set([...(games.data||[]).map(g=>({...g.data,id:g.id,updated_at:g.updated_at,group:'games'})),...(films.data||[]).map(t=>({...t,group:'screenfile'}))].sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,10))
 })
 return()=>{alive=false}
 },[])
 const t=titles[index]
 if(!t)return null
 return <section className="recent">
 <div className="frameTop"><h2>Recently updated</h2><div><button aria-label="Previous title" onClick={()=>select((index+titles.length-1)%titles.length)}><ChevronLeft/></button><button aria-label="Next title" onClick={()=>select((index+1)%titles.length)}><ChevronRight/></button></div></div>
 <div className="spot">
 <button className="spotLead" key={t.id} onClick={()=>visit(t.group,t.id)}>
 <img src={t.backdrop||t.poster?.replace('library_600x900_2x.jpg','library_hero.jpg')||'/polar.svg'} alt="" onError={ev=>{ev.currentTarget.style.opacity='0'}}/>
 <small>{t.group==='games'?'SAVEFILE':'SCREENFILE'}　 /　{t.release?.slice(0,4)}</small>
 <strong>{t.title}</strong><span>Open in library <ArrowUpRight size={18}/></span></button>
 <div className="spotList">{titles.map((o,i)=><button key={o.id} aria-pressed={i===index} onClick={()=>select(i)}><img src={o.poster||'/favicon.svg'} alt=""/><span>{o.title}<small>{o.group==='games'?'Games':'ScreenFile'}</small></span></button>)}</div>
 </div></section>
}
