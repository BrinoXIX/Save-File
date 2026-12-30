import {CatalogueAdmin} from './TitleDesk'
import {Invitations} from './Access'
import SiteLogos from './SiteLogos'
import LoginArt from './LoginArt'
import {Ideas} from './Discussion'
import {useEffect,useState,ReactNode} from 'react'
import {supabase} from './supabase'
import {useRows,Bars,Metrics,Loading} from './Archive'
const db=supabase!
type Row=Record<string,any>
const tabs=['Overview','Invitations','Members','Title editor','Suggestions','Catalogue','Profiles','Reports','Announcements','Website logos','Login backgrounds','Settings','Activity log']
const tabURL=(t:string)=>t==='Overview'?'#admin':'#admin/'+t.toLowerCase().replaceAll(' ','-')
const blank={title:'',art:'',poster:'',description:'',genre:'',featured:false}
export default function Operations({members}:{members:ReactNode}){
 const tab=tabs.find(t=>tabURL(t)===location.hash)||'Overview'
 const [stats,set]=useState<Row>(),[message,msg]=useState(''),[draft,edit]=useState<Row|null>(null),[busy,lock]=useState(false),[filter,by]=useState('All'),[query,search]=useState(''),[page,go]=useState(0)
 const table=tab==='Catalogue'?'sf_catalog':tab==='Reports'?'sf_flags':tab==='Activity log'?'sf_log':tab==='Settings'?'sf_rules':'sf_entries'
 const data=useRows(table,table==='sf_rules'?'id':'created_at'),people=useRows('sf_people','handle','id,handle,name,bio'),posts=useRows('sf_entries')
 useEffect(()=>{if(tab==='Overview')db.rpc('sf_overview').then(({data,error})=>{if(error)msg(error.message);else set(data)})},[tab])
 async function save(request:PromiseLike<any>){
 lock(true);msg('')
 try{const {error}=await request;if(error)throw error;data.refresh();posts.refresh();people.refresh();edit(null);msg('Saved.')}catch(e:any){msg(e.message)}finally{lock(false)}
 }
 const rows=(tab==='Profiles'?[...people.rows,...data.rows]:data.rows).filter(r=>JSON.stringify(r).toLowerCase().includes(query.toLowerCase())&&(filter==='All'||(filter==='Open'?!r.resolved:filter==='Reviews'?!!r.review:!!r.featured)))
 return <main className="ops">
 <select className="opsSelect" aria-label="Admin section" value={tab} onChange={e=>location.hash=tabURL(e.target.value)}>{tabs.map(t=><option key={t}>{t}</option>)}</select><aside><small>SaveFile / Admin</small>{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{location.hash=tabURL(t);edit(null);search('');by('All');go(0);msg('')}}>{t}</button>)}</aside>
 <section key={tab}><small>Operations　/　{new Date().toLocaleDateString()}</small><h1>{tab}</h1>{tab==="Catalogue"&&<a href="#admin/title-editor">Edit RAWG and TMDB titles, DLC, editions and series ↗</a>}
 <p role="status">{message||data.error}</p>
 {tab==='Overview'?stats?<><Metrics items={{Members:stats.members,Games:stats.games,'Screen titles':stats.screen,'Play logs':stats.sessions}}/><h2>Signups · last 14 days (UTC)</h2><Bars values={Array.from({length:14},(_,i)=>{const day=new Date(Date.now()-(13-i)*86400000).toISOString().slice(0,10);return {label:day.slice(8),count:(stats.joins||[]).filter((v:string)=>v===day).length}})}/></>:!message&&<Loading error=""/>:
 tab==='Title editor'?<CatalogueAdmin/>:tab==='Invitations'?<Invitations/>:tab==='Website logos'?<SiteLogos/>:tab==='Login backgrounds'?<LoginArt/>:tab==='Members'?members:tab==='Suggestions'?<Ideas admin/>:
 tab==='Announcements'?<div className="refine"><a href="#updates">Manage updates & notifications ↗</a></div>:
 tab==='Settings'?data.rows[0]&&<form className="edit-form" key={JSON.stringify(data.rows[0])} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(confirm('Apply these settings across SaveFile?'))void save(db.from('sf_rules').update({publishing:f.has('publish'),connections:f.has('connect')}).eq('id',1))}}>
 
 <h2>Profile permissions</h2><label><input type="checkbox" name="publish" defaultChecked={data.rows[0].publishing}/> Allow member profiles and game publishing</label>
 <label><input type="checkbox" name="connect" defaultChecked={data.rows[0].connections}/> Allow new follows</label><p>Disabling either option pauses new activity. Shared games remain visible until unpublished.</p><button disabled={busy} className="ember">Save changes</button></form>:
 <>
 <div className="refine"><input type="search" aria-label="Search records" placeholder="Search records" value={query} onChange={e=>{search(e.target.value);go(0)}}/>{tab!=='Activity log'&&<select aria-label="Filter records" value={filter} onChange={e=>{by(e.target.value);go(0)}}><option>All</option><option>{tab==='Reports'?'Open':tab==='Catalogue'?'Featured':'Reviews'}</option></select>}
 {tab==='Catalogue'&&<button onClick={()=>edit(blank)}>+ Add game</button>}</div>
 {draft&&<form className="edit-form" onSubmit={e=>{e.preventDefault();void save(db.from('sf_catalog').upsert(draft))}}>
 {['title','genre','poster','art','description'].map(k=><label key={k}>{k==='art'?'Wide artwork URL':k==='poster'?'Poster URL':k}<input required maxLength={k==='title'?160:k==='description'?400:2000} pattern={['art','poster'].includes(k)?'https://.+':undefined} value={draft[k]} onChange={e=>edit({...draft,[k]:e.target.value})}/></label>)}
 <label><input type="checkbox" checked={draft.featured} onChange={e=>edit({...draft,featured:e.target.checked})}/> Feature on home</label><button className="ember" disabled={busy}>Save game</button><button type="button" onClick={()=>edit(null)}>Cancel</button></form>}
 <div className="records"><table><thead><tr><th>Record</th><th>Details</th><th>Date / actions</th></tr></thead><tbody>
 {rows.slice(page*10,page*10+10).map(r=>{
 const match=posts.rows.find(x=>x.id===r.subject)||people.rows.find(x=>x.id===r.subject)
 return <tr key={r.id}><td>{r.action||r.title||r.handle||(r.resolved?'Resolved':'Open')}<br/>{r.author&&people.rows.find(p=>p.id===r.author)?.handle}</td>
 <td>{r.bio||r.review||r.reason||r.genre||r.shelf}{r.featured&&' · Featured'}{r.subject&&<><p>Reporter · {r.reporter}</p><p>Subject · {match?.title||match?.handle||'Removed'} {r.subject}</p><p>{match?.review||match?.bio}</p></>}</td><td>{r.created_at&&new Date(r.created_at).toLocaleString()}
 {tab==='Catalogue'&&<button onClick={()=>edit(r)}>Edit</button>}
 {tab==='Reports'&&<button disabled={busy} onClick={()=>save(db.from('sf_flags').update({resolved:!r.resolved}).eq('id',r.id))}>{r.resolved?'Reopen':'Resolve'}</button>}
 {(tab==='Catalogue'||tab==='Profiles'||match)&&<button disabled={busy} onClick={()=>{const item=match||r;if(confirm(item.handle?'Remove this member profile, shared games and connections?':'Remove this published item? Private games will remain.'))void save(db.from(item.handle?'sf_people':tab==='Catalogue'?'sf_catalog':'sf_entries').delete().eq('id',item.id))}}>Remove</button>}</td></tr>})}</tbody></table></div>
 <div className="refine"><button disabled={!page} onClick={()=>go(page-1)}>Previous</button> Page {page+1} · {rows.length} records <button disabled={(page+1)*10>=rows.length} onClick={()=>go(page+1)}>Next</button></div>
 </>}
 </section></main>
}
