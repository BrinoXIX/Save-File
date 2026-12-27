import {useEffect,useState,useRef} from 'react'
import {supabase} from './supabase'
import {useRows} from './Archive'
const db=supabase!
type Comment={id:string;parent:string|null;body:string;byline:string;avatar:string;author:string;created_at:string}
const date=(s:string)=>new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
export function Discussion({post,uid,admin,wall=false}:{post:string;uid:string;admin:boolean;wall?:boolean}){
 const table=wall?'sf_threads':'sf_comments'
 const [rows,set]=useState<Comment[]>([]),[reply,target]=useState<Comment>(),[body,write]=useState(''),[error,warn]=useState(''),[busy,lock]=useState(false),[limit,more]=useState(30),[count,total]=useState(0)
 const field=useRef<HTMLTextAreaElement>(null),[version,refresh]=useState(0)
 useEffect(()=>{
 let live=true
 db.from(table).select('*',{count:'exact'}).eq('post',post).order('created_at').order('id').limit(limit).then(({data,error,count})=>{
 if(!live)return
 if(error)return warn(error.message)
 set(data||[]);total(count||0)
 })
 return()=>{live=false}
 },[post,limit,version,table])
 async function send(id?:string){
 if(busy||(!id&&!body.trim()))return
 if(id&&!confirm('Delete this comment and its replies?'))return
 lock(true);warn('')
 const result=id?await db.from(table).delete().eq('id',id):await db.from(table).insert({post,body:body.trim(),parent:reply?.parent||reply?.id||null})
 lock(false)
 if(result.error)return warn(result.error.message)
 if(!id){write('');more(Math.max(limit,count+1))}
 target(undefined);refresh(v=>v+1)
 }
 function line(c:Comment){
 return <div className="byline" key={c.id}><span>{c.avatar?<img loading="lazy" alt="" src={c.avatar}/>:c.byline.charAt(0).toUpperCase()}</span><div>
 <strong>{c.byline}</strong> <time>{date(c.created_at)}</time><p>{c.body}</p>
 <button disabled={busy} onClick={()=>{target(c);write(old=>old|| (c.parent?'@'+c.byline+' ':''));field.current?.focus()}}>Reply</button>
 {(admin||uid===c.author)&&<button disabled={busy} onClick={()=>send(c.id)}>Delete</button>}</div></div>
 }
 return <section className="talk"><header><h2>Discussion · {count}</h2><button onClick={()=>refresh(v=>v+1)}>Refresh</button></header>
 {rows.filter(c=>!c.parent).map(c=><div className="thread" key={c.id}>{line(c)}{rows.filter(r=>r.parent===c.id).map(line)}</div>)}
 {count>rows.length&&<button onClick={()=>more(limit+30)}>More comments</button>}
 <form onSubmit={e=>{e.preventDefault();void send()}}>
 {reply&&<div>Replying to {reply.byline} <button type="button" onClick={()=>{target(undefined);write('')}}>Cancel</button></div>}
 <textarea ref={field} disabled={busy} aria-label="Comment" placeholder="Join the discussion…" value={body} maxLength={1500} onChange={e=>write(e.target.value)}/>
 <footer><span>Members see your username or display name and photo as they are when you post.</span><button className="primary" disabled={!body.trim()||busy}>{reply?'Post reply':'Comment'}</button></footer>
 {error&&<p role="alert">{error}</p>}</form></section>
}
export function Ideas({admin=false}:{admin?:boolean}){
 const list=useRows('sf_ideas'),[error,warn]=useState(''),[busy,lock]=useState(false),[kind,pick]=useState('Feature'),[body,write]=useState('')
 async function save(id?:string,status?:string){
 lock(true);warn('')
 const result=id?await db.from('sf_ideas').update({status}).eq('id',id).select('id').single():await db.from('sf_ideas').insert({kind,body:body.trim()})
 lock(false)
 if(result.error)return warn(result.error.message)
 if(!id)write('')
 list.refresh()
 }
 return <section className="talk ideas"><header><h2>{admin?'Member suggestions':'Suggestions'}</h2><button onClick={list.refresh}>Refresh</button></header>
 {!admin&&<form onSubmit={e=>{e.preventDefault();void save()}}>
 <select aria-label="Suggestion type" value={kind} onChange={e=>pick(e.target.value)}><option>Feature</option><option>Improvement</option><option>Bug</option></select>
 <textarea disabled={busy} aria-label="Suggestion" maxLength={2000} placeholder="What would you change in SaveFile or ScreenFile?" value={body} onChange={e=>write(e.target.value)}/>
 <footer><span>Private to you and the administrator. Track responses here.</span><button className="primary" disabled={!body.trim()||busy}>Send suggestion</button></footer></form>}
 {(error||list.error)&&<p role="alert">{error||list.error}</p>}
 {!list.loading&&!list.error&&!list.rows.length&&<p>No suggestions yet.</p>}
 {list.rows.map(r=><div className="thread" key={r.id}><strong>{r.kind}</strong> <time>{date(r.created_at)}</time><p>{r.body}</p>{admin?<select aria-label="Update status" disabled={busy} value={r.status} onChange={e=>save(r.id,e.target.value)}>{['Submitted','Under review','Planned','Released','Closed'].map(s=><option key={s}>{s}</option>)}</select>:<b>{r.status}</b>}</div>)}
 </section>
}
