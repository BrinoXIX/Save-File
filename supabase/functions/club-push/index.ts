import {createClient} from 'npm:@supabase/supabase-js@2'
import push from 'npm:web-push@3.6.7'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
Deno.serve(async req=>{
 const token=req.headers.get('x-dispatch')
 if(!token||req.method!=='POST')return new Response(null,{status:403})
 const {data:key}=await db.from('sf_dispatch').select('*').eq('id',1).single()
 if(!key||token!==key.token)return new Response(null,{status:403})
 if(!key.pub){
  const pair=push.generateVAPIDKeys()
  const {error}=await db.from('sf_dispatch').update({pub:pair.publicKey,secret:pair.privateKey}).eq('id',1).is('pub',null)
  return Response.json({ready:!error})
 }
 if((await req.json()).probe){
 const pair=push.generateVAPIDKeys()
 const sample=push.generateRequestDetails({endpoint:'https://web.push.apple.com/probe',keys:{p256dh:pair.publicKey,auth:pair.privateKey.slice(0,22)}},'test',{vapidDetails:{subject:'https://save-file-three.vercel.app',publicKey:key.pub,privateKey:key.secret}})
 return Response.json({signed:!!sample.headers.Authorization,encrypted:sample.body.length>0})
 }
 const now=Date.now()
 const {data:devices,error}=await db.from('sf_devices').select('*').lte('last_sent',new Date(now-3600000).toISOString()).order('last_sent').limit(500)
 if(error)return new Response(null,{status:500})
 const news=await Promise.all(['savefile_posts','savefile_updates'].map(async(t,i)=>{
  const {data}=await db.from(t).select('id,title,updated_at').eq('published',true).eq('user_id','8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1').order('updated_at',{ascending:false}).limit(1)
  return data?.length?{title:i?'SaveFile · Updates':'SaveFile · Journal',body:data[0].title,route:i?'#updates':'#blogs/'+data[0].id,at:Date.parse(data[0].updated_at)}:null
 }))
 const recent=news.filter(Boolean).sort((a,b)=>b!.at-a!.at)[0]
 let sent=0
 for(const d of devices.filter(x=>now-Date.parse(x.last_sent)>=x.hours*3600000).slice(0,50)){
  const where=()=>db.from('sf_devices')
  try{
   const {data:{user},error}=await db.auth.admin.getUserById(d.member)
   if(error||!user)continue
   if(Date.parse(user.banned_until||'')>now){await where().delete().eq('endpoint',d.endpoint);continue}
   const choices=[['SaveFile','Ready for another session? Pick a game from your library.','#games'],['ScreenFile','What’s next on your watchlist?','#screenfile'],['SaveFile','Finished something lately? Update your collection.','#dashboard']]
   const [title,body,route]=choices[Math.floor(now/(d.hours*3600000))%3]
   const payload=recent&&recent.at>Date.parse(d.last_sent)?recent:{title,body,route}
   const request=push.generateRequestDetails({endpoint:d.endpoint,keys:d.keys},JSON.stringify(payload),{TTL:1800,vapidDetails:{subject:'https://save-file-three.vercel.app',publicKey:key.pub,privateKey:key.secret}})
   const {data}=await where().update({last_sent:new Date(now).toISOString()}).eq('endpoint',d.endpoint).eq('last_sent',d.last_sent).select('endpoint')
   if(!data?.length)continue
   const res=await fetch(d.endpoint,{method:'POST',headers:request.headers,body:request.body,redirect:'error',signal:AbortSignal.timeout(6000)})
   if([404,410].includes(res.status))await where().delete().eq('endpoint',d.endpoint)
   if(res.ok)sent++;else console.warn('Push status',res.status)
   await res.body?.cancel()
  }catch{console.warn('Delivery failed')}
 }
 return Response.json({sent})
})
