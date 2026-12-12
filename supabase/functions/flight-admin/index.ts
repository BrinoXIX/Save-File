import {createClient} from 'npm:@supabase/supabase-js@2'
const owner='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Cache-Control':'no-store'}
Deno.serve(async req=>{
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers})
 if(req.method==='OPTIONS')return new Response(null,{headers})
 const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
 if(!token||req.method!=='POST')return reply({},403)
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:{user}}=await db.auth.getUser(token)
 if(user?.id!==owner)return reply({},403)
 const {action,id,page}=await req.json()
 const admin=db.auth.admin
 if(action==='list'&&Number.isInteger(page)&&page>0){
 const {data,error}=await admin.listUsers({page,perPage:30})
 if(error)return reply({},500)
 const {data:profiles,error:e}=await db.from('sf_profiles').select('id,display_name,username').in('id',data.users.map(u=>u.id))
 if(e)return reply({},500)
 return reply(data.users.map(u=>({id:u.id,email:u.email,joined:u.created_at,banned:Date.parse(u.banned_until||'')>Date.now(),...profiles?.find(p=>p.id===u.id)})))
 }
 if(typeof id!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(id)||id===owner||!['ban','unban','remove'].includes(action))return reply({},400)
 const {error}=action==='remove'?await admin.deleteUser(id):await admin.updateUserById(id,{ban_duration:action==='ban'?'876000h':'none'})
 if(error)return reply({},400)
 if(action==='ban'){
 const {error:e}=await db.from('savefile_shares').delete().eq('user_id',id)
 if(e)return reply({warning:'Banned, but could not revoke the share link.'})
 }
 return reply({ok:true})
})
