import {createClient} from '@supabase/supabase-js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 const projectUrl=process.env.VITE_SUPABASE_URL,publicKey=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
 if(!projectUrl||!publicKey)return res.status(503).json({error:'Configure Supabase environment variables in Vercel.'});
 const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(!token)return res.status(401).json({error:'Sign in to search games.'});
 try{
 const client=createClient(projectUrl,publicKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);if(error||!user)return res.status(401).json({error:'Your session expired. Sign in again.'});
 const key=process.env.RAWG_API_KEY;if(!key)return res.status(503).json({error:'Add RAWG_API_KEY to your Vercel environment variables and redeploy.'});
 const params=new URL(req.url,'https://savefile.local').searchParams,id=params.get('id'),search=(params.get('search')||'').trim();
 if(id&&!/^\d+$/.test(id))return res.status(400).json({error:'Invalid game ID'});
 const trending=!id&&params.get('trending')==='1';if(!id&&!trending&&(!search||search.length>200))return res.status(400).json({error:'Enter a search between 1 and 200 characters.'});
 const url=new URL('https://api.rawg.io/api/games'+(id?'/'+id+(params.get('screenshots')==='1'?'/screenshots':''):''));url.searchParams.set('key',key);if(trending){const today=new Date();url.searchParams.set('dates',new Date(+today-90*86400000).toISOString().slice(0,10)+','+today.toISOString().slice(0,10));url.searchParams.set('ordering','-added');url.searchParams.set('page_size','10')}else if(!id){url.searchParams.set('search',search);url.searchParams.set('page_size','12');}
 const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
 if(!response.ok)return res.status(502).json({error:response.status===401||response.status===403?'RAWG rejected your key. Update RAWG_API_KEY in Vercel and redeploy.':response.status===429?'RAWG rate limit reached. Try again later.':'RAWG is temporarily unavailable.'});
 return res.status(200).json(await response.json());
 }catch{return res.status(502).json({error:'Could not reach the game service. Please try again.'});}
}
