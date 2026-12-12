import {createClient} from '@supabase/supabase-js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 const token=(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!token)return res.status(401).json({error:'Sign in to search ScreenFile.'});
 try{
 const client=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);
 if(error||!user)return res.status(401).json({error:'Your session expired. Please sign in again.'});
 const p=new URL(req.url,'https://savefile.local').searchParams,id=p.get('id'),type=p.get('type'),q=(p.get('search')||'').trim();
 if(id?(!/^\d{1,12}$/.test(id)||!['movie','tv'].includes(type)):(!q||q.length>200))return res.status(400).json({error:'Enter a title to search, or a valid movie/series ID.'});
 const key=process.env.TMDB_API_KEY,access=process.env.TMDB_READ_ACCESS_TOKEN;
 if(!key&&!access)return res.status(503).json({error:'TMDB search needs setup: add TMDB_API_KEY in Vercel environment variables and redeploy. You can still add titles manually.'});
 const url=new URL('https://api.themoviedb.org/3/'+(id?`${type}/${id}`:'search/multi'));
 if(key&&!access)url.searchParams.set('api_key',key);
 url.searchParams.set('language','en-US');
 if(id){url.searchParams.set('append_to_response','credits,images');if(p.get('stills')==='1')url.searchParams.set('include_image_language','null,en');}else{url.searchParams.set('query',q);url.searchParams.set('include_adult','false');}
 const response=await fetch(url,{headers:access?{Authorization:`Bearer ${access}`}:{},signal:AbortSignal.timeout(15000)});
 if(!response.ok)return res.status(502).json({error:response.status===401?'TMDB rejected the configured key. Update it in Vercel.':response.status===429?'TMDB is busy. Try again shortly.':'Could not reach TMDB. Try again.'});
 const data=await response.json();
 return res.status(200).json(id?data:{results:(data.results||[]).filter(x=>['movie','tv'].includes(x.media_type)).slice(0,20)});
 }catch{return res.status(502).json({error:'Search is unavailable. Please try again shortly.'});}
}
