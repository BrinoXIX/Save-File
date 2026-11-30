import {supabase} from './supabase';
const json=(data:unknown,status=200)=>Response.json(data,{status});
// Keep the UI transport small; Supabase enforces ownership through RLS.
export async function appFetch(path:string,init:RequestInit={}):Promise<Response>{
 if(!supabase)return json({error:'Supabase is not configured.'},503);
 try{
 const {data:{session},error:sessionError}=await supabase.auth.getSession();if(sessionError)throw sessionError;if(!session)return json({error:'Your session expired. Sign in again.'},401);
 if(path.startsWith('/api/rawg'))return fetch(path,{...init,headers:{Authorization:`Bearer ${session.access_token}`}});
 if(!path.startsWith('/api/games'))throw Error('Unknown request');
 if(init.method==='POST'){
  const game=JSON.parse(String(init.body));
  const {data,error}=await supabase.from('savefile_games').upsert({id:game.id,user_id:session.user.id,data:game},{onConflict:'id'}).select('data').single();if(error)throw error;return json(data.data);
 }
 if(init.method==='DELETE'){
  const id=new URL(path,window.location.origin).searchParams.get('id');if(!id)throw Error('Missing game ID');
  const {error}=await supabase.from('savefile_games').delete().eq('id',id).eq('user_id',session.user.id);if(error)throw error;return json({ok:true});
 }
 // Page through the entire collection rather than silently stopping at 1,000 rows.
 const games:unknown[]=[];for(let start=0;;start+=500){const {data,error}=await supabase.from('savefile_games').select('data').eq('user_id',session.user.id).order('updated_at',{ascending:false}).order('id').range(start,start+499);if(error)throw error;games.push(...data.map(r=>r.data));if(data.length<500)break;}return json(games);
 }catch(e:any){return json({error:e.code==='23505'?'This RAWG game is already in your collection.':e.message||'Could not connect. Check your internet connection and try again.'},400)}
}
