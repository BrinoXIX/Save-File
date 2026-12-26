import {Badge} from './Circle'
import {Alerts} from './Club'
import {useState} from 'react'
import {Heading,Loading,useRows,Game} from './Archive'
import {supabase} from './supabase'
const db=supabase!
type Row=Record<string,any>
export function Social({uid='',player='',guest=false}:{uid?:string;player?:string;guest?:boolean}){
 const people=useRows('sf_people','handle'),feed=useRows('sf_entries'),[note,msg]=useState('')
 const collection=new URLSearchParams(location.hash.split('?')[1]).get('shelf')
 player=player.split('?')[0]
 const profiles=people.rows,entries=feed.rows,person=profiles.find(p=>p.id===player)

 if(people.loading||feed.loading||people.error||feed.error)return <Loading error={people.error||feed.error}/>
 const refresh=()=>{people.refresh();feed.refresh()}
 return <main className="terminal social">{!guest&&!player&&<a className="ideaLink" href="#suggestions">Suggest a feature or improvement ↗</a>}
 {guest&&<a className="airbrand" href="/">SaveFile ↗</a>}
 {player?<>{person?<><Identity person={person}/><p>{person.bio}</p>
 <Heading title={collection||'Published games'} tag="Public archive"/>
 <div className="refine"><a href={'#player/'+player}>All games</a>{Array.from(new Set(entries.filter(e=>e.author===player&&e.shelf).map(e=>e.shelf as string))).map(s=><a key={s} href={'#player/'+player+'?shelf='+encodeURIComponent(s)}>{s}</a>)}
 <button onClick={async()=>{try{await navigator.clipboard.writeText(location.href);msg('Link copied.')}catch{msg(location.href)}}}>Copy link</button></div>
 <Posts entries={entries.filter(e=>e.author===player&&(!collection||e.shelf===collection))} people={profiles} uid={uid} msg={msg} refresh={refresh}/></>:<h2>This profile is private or unavailable.</h2>}</>:<>
 <a href="#friends">← Friends</a><h1>Profile settings</h1></>}
 {uid&&<Network {...{uid,player,profiles,entries,refresh,msg}}/>}
 <p role="status">{note}</p>
 </main>
}
function Identity({person:p}:{person:Row}){return <div className="identity">{p.avatar&&<img src={p.avatar} alt=""/>}<div><small>@{p.handle}</small><h2>{p.name} <Badge id={p.id}/></h2></div></div>}
function Network({uid,player,profiles,entries,refresh,msg}:{uid:string;player:string;profiles:Row[];entries:Row[];refresh:()=>void;msg:(s:string)=>void}){
 const links=useRows('sf_links'),rules=useRows('sf_rules','id'),own=useRows('savefile_games','updated_at','id,data,updated_at')
 const me=profiles.find(p=>p.id===uid),[bio,setBio]=useState(me?.bio||''),[avatar,include]=useState(!!me?.avatar),[game,select]=useState(''),[busy,lock]=useState(false)
 const following=links.rows.filter(l=>l.actor===uid).map(l=>l.target)
 const myGames:Game[]=own.rows.map(x=>x.data)
 const canWrite=rules.rows[0]?.publishing
 async function act(fn:()=>Promise<any>){
 lock(true);msg('')
 try{const {error}=await fn();if(error)throw error;refresh();links.refresh();msg('Changes saved.')}catch(e:any){msg(e.message||'Try again.')}finally{lock(false)}
 }
 async function publish(){
 if(!confirm('Make your display name, username, bio and selected photo visible on the web?'))return
 await act(async()=>{
 const {data:p,error}=await db.from('sf_profiles').select('*').eq('id',uid).maybeSingle()
 if(error||!p)throw Error('Save your name and username under Dashboard → Edit profile first.')
 return await db.from('sf_people').upsert({id:uid,name:p.display_name,handle:p.username,avatar:avatar?p.avatar:'',bio})
 })
 }
 function share(){
 const g=myGames.find(t=>t.id===game)
 if(!g||!confirm('Publish '+g.title+', cover, rating and collection name to the web? Screenshots stay private.'))return
 void act(async()=>await db.from('sf_entries').upsert({author:uid,game:g.id,title:g.title,poster:g.poster.startsWith('https://')?g.poster:'',rating:g.rating,review:'',shelf:g.shelf||'',created_at:new Date().toISOString()},{onConflict:'author,game'}))
 }
 if(player)return <div className="refine"><a href="#friends">← Friends</a>{me&&player!==uid&&<button disabled={busy||(!following.includes(player)&&!rules.rows[0]?.connections)} onClick={()=>act(async()=>following.includes(player)?await db.from('sf_links').delete().eq('actor',uid).eq('target',player):await db.from('sf_links').insert({target:player}))}>{following.includes(player)?'Unfollow':'Follow'}</button>}{player!==uid&&<button onClick={()=>report(player,msg)}>Report profile</button>}</div>
 return <>
 <section className="myTake">
 <h2>{me?'Your public profile':'Set up your public profile'}</h2>
 <p>Profiles are optional. Only the games you explicitly publish appear here. Republish a game to update its public copy.</p>
 <label>Public bio<textarea maxLength={250} value={bio} onChange={e=>setBio(e.target.value)}/></label>
 <label><input type="checkbox" checked={avatar} onChange={e=>include(e.target.checked)}/> Include my profile photo</label>
 <div className="refine"><button disabled={!canWrite||busy} onClick={publish}>{me?'Update public profile':'Publish profile'}</button>
 {!canWrite&&<span>Publishing paused</span>}
 {me&&<><a href={'#player/'+uid}>View profile</a><button onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+'/#player/'+uid);msg('Public link copied.')}catch{msg(location.origin+'/#player/'+uid)}}}>Copy public link</button><button disabled={busy} onClick={()=>{if(confirm('Remove your public profile, posts, friendships and shared chats? Your private library stays intact.'))void act(async()=>await db.from('sf_people').delete().eq('id',uid))}}>Go private</button></>}</div>
 {me&&<div className="refine"><select aria-label="Game to publish" value={game} onChange={e=>select(e.target.value)}><option value="">Choose a game</option>{myGames.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select><button disabled={!game||busy||!canWrite} onClick={share}>Publish game</button></div>}
 </section>
 {me&&<><Heading title="Published games" tag="Visible on your profile"/><Posts entries={entries.filter(e=>e.author===uid)} people={profiles} uid={uid} msg={msg} refresh={refresh}/></>}
 </>
}
async function report(subject:string,msg:(s:string)=>void){
 const reason=prompt('What should the moderator investigate?')?.trim()
 if(!reason)return
 const {error}=await db.from('sf_flags').insert({subject,reason:reason.slice(0,500)})
 msg(error?error.code==='23505'?'Already reported.':error.message:'Report sent to the administrator.')
}
function Posts({entries,people,uid,msg,refresh}:{entries:Row[];people:Row[];uid:string;msg:(s:string)=>void;refresh:()=>void}){
 const [limit,more]=useState(12)
 return <>{!entries.length&&<p>No published games here yet.</p>}{entries.slice(0,limit).map(e=><article className="dispatch" key={e.id}>{e.poster&&<img alt="" loading="lazy" src={e.poster}/>}<div>
 <a href={'#player/'+e.author}>@{people.find(p=>p.id===e.author)?.handle} · {new Date(e.created_at).toLocaleDateString()}</a>
 <h3>{e.title} {e.rating!==null&&' · ★ '+e.rating}</h3><small>{e.shelf}</small><p>{e.review}</p>
 {uid&&(uid===e.author?<button onClick={async()=>{if(!confirm('Remove public copy?'))return;const {error}=await db.from('sf_entries').delete().eq('id',e.id);if(error)msg(error.message);else refresh()}}>Unpublish</button>:<button onClick={()=>report(e.id,msg)}>Report</button>)}</div></article>)}{limit<entries.length&&<button className="ember" onClick={()=>more(limit+12)}>Load more</button>}</>
}
export function Inbox({uid}:{uid:string}){
 const prices=useRows("sf_prices","id"),radar=useRows("sf_radar")
 const nights=useRows('sf_nights','created_at','id,author,title,created_at,pair'),updates=useRows('savefile_updates'),links=useRows('sf_links'),people=useRows('sf_people','id')
 const key='read-'+uid,[read,mark]=useState(localStorage.getItem(key)||'')
 const items=[
 ...prices.rows.filter(x=>x.alert_at).map(x=>({time:x.alert_at,title:'Steam · '+x.title+' reached your target · ₹'+x.current_price/100,url:'#prices'})),
 ...radar.rows.map(x=>({time:new Date(x.release_date+'T00:00:00+05:30').toISOString(),title:'Release day · '+x.title,url:'#radar?following=1'})).filter(x=>Date.parse(x.time)<=Date.now()),
 ...nights.rows.filter(r=>r.author!==uid).map(r=>({time:r.created_at,title:'Tonight · '+(people.rows.find(p=>p.id===r.author)?.name||'A friend')+' suggested '+r.title,url:'#tonight?pair='+r.pair})),...updates.rows.filter(r=>r.published).map(r=>({time:r.created_at,title:r.title,url:'#updates'})),...links.rows.filter(r=>r.target===uid).map(l=>({time:l.created_at,title:'New follower · @'+people.rows.find(p=>p.id===l.actor)?.handle,url:'#player/'+l.actor}))].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))
 return <main className="terminal"><Heading tag="News, friends and polls" title="Notifications"/><Requests uid={uid}/><Alerts/><button className="ember" onClick={()=>{const stamp=new Date().toISOString();localStorage.setItem(key,stamp);mark(stamp)}}>Mark all read on this device</button>{items.map(r=><a className="dispatch" key={r.time+r.title} href={r.url}>{(!read||Date.parse(r.time)>Date.parse(read))&&'● '}{r.title} · {new Date(r.time).toLocaleDateString()}</a>)}{!items.length&&<p>No notifications yet.</p>}</main>
}

function Requests({uid}:{uid:string}){
 const pairs=useRows('sf_pairs')
 const n=pairs.rows.filter(p=>!p.accepted&&p.recipient===uid).length
 return <div className="refine"><a href="#friends">{n?n+' pending friend requests':'Friends & messages'} ↗</a></div>
}
