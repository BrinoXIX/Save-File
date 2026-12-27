import {test} from 'node:test'
import assert from 'node:assert/strict'
import rawg from '../api/rawg.mjs'
import tmdb from '../api/tmdb.mjs'

test('Authenticated gallery requests use the correct game and TV endpoints',async()=>{
 Object.assign(process.env,{VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_PUBLISHABLE_KEY:'test',RAWG_API_KEY:'test',TMDB_API_KEY:'test'})
 const original=global.fetch,urls=[]
 global.fetch=async input=>{
  const url=new URL(String(input))
  if(url.pathname.endsWith("/rpc/sf_access"))return Response.json(true)
  if(url.pathname.includes('/auth/v1/user'))return Response.json({id:'user',app_metadata:{},user_metadata:{}})
  urls.push(url)
  return Response.json({results:[],images:{backdrops:[]}})
 }
 try{
 for(const [handler,url] of [[rawg,'/api/rawg?id=123&screenshots=1'],[tmdb,'/api/tmdb?id=49&type=tv&stills=1&related=1'],[rawg,'/api/rawg?id=123&relation=dlc'],[rawg,'/api/rawg?id=123&relation=series']]){
 const res={setHeader(){},status(code){this.code=code;return this},json(body){this.body=body}}
 await handler({url,method:'GET',headers:{authorization:'Bearer example'}},res)
 assert.equal(res.code,200)
 }
 assert.equal(urls[0].pathname,'/api/games/123/screenshots')
 assert.equal(urls[1].pathname,'/3/tv/49')
 assert.equal(urls[1].searchParams.get('append_to_response'),'credits,images,recommendations')
 assert.equal(urls[2].pathname,'/api/games/123/additions')
 assert.equal(urls[3].pathname,'/api/games/123/game-series')
 assert.equal(urls[1].searchParams.get('include_image_language'),'null,en')
 }finally{global.fetch=original}
})
