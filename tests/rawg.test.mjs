import {test} from 'node:test';import assert from 'node:assert/strict';import handler from '../api/rawg.mjs';
test('RAWG server checks authentication and keeps key server-side',async()=>{
 process.env.VITE_SUPABASE_URL='https://test.supabase.co';process.env.VITE_SUPABASE_PUBLISHABLE_KEY='publishable-test';process.env.RAWG_API_KEY='server-test-key';
 const original=global.fetch;const calls=[];
 global.fetch=async(input,options)=>{const url=String(input);calls.push(url);if(url.includes('/auth/v1/user'))return Response.json({id:'test-user',email:'test@example.com',app_metadata:{},user_metadata:{},aud:'authenticated',created_at:''});return Response.json({results:[{id:1,name:'Test game'}]});};
 const run=async(req)=>{let status,body;const headers={};const res={setHeader:(k,v)=>headers[k]=v,status(n){status=n;return this},json(d){body=d;return this}};await handler(req,res);return {status,body,headers};};
 try{
 assert.equal((await run({method:'GET',headers:{},url:'/api/rawg?search=test'})).status,401);assert.equal(calls.length,0);
 const result=await run({method:'GET',headers:{authorization:'Bearer test-token'},url:'/api/rawg?search=red%20dead'});assert.equal(result.status,200);assert.equal(result.body.results[0].name,'Test game');assert.equal(result.headers['Cache-Control'],'no-store');assert.ok(calls.some(x=>x.includes('api.rawg.io')&&x.includes('key=server-test-key')));assert.ok(!JSON.stringify(result.body).includes('server-test-key'));
 assert.equal((await run({method:'GET',headers:{authorization:'Bearer test-token'},url:'/api/rawg?id=../secrets'})).status,400);
 assert.equal((await run({method:'POST',headers:{},url:'/api/rawg'})).status,405);
 global.fetch=async()=>Response.json({message:'invalid token'},{status:401});assert.equal((await run({method:'GET',headers:{authorization:'Bearer invalid'},url:'/api/rawg?search=test'})).status,401);
 }finally{global.fetch=original;delete process.env.RAWG_API_KEY;}
});
