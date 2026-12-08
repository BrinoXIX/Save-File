import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('Share capability: anonymous read, private tables, owner isolation, live updates and revocation',async()=>{
 const db=new PGlite();try{
 await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;create publication supabase_realtime;`);
 await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/sharing.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/reviews.sql',import.meta.url),'utf8'));
 const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003';
 await db.query('insert into auth.users values ($1,$3),($2,$3)',[owner,other,{private_note:'never expose',savefile_banner:{logo:'https://example.com/logo.png',gameId:id,media:'secret old video'}}]);
 await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 await db.query('insert into public.savefile_games(id,user_id,data) values($1,$2,$3)',[id,owner,{id,title:'My game',poster:'',developer:'Studio',release:'2020-01-01',genre:'RPG',synopsis:'Story',status:'playing',rating:9,review:'A memorable world.\nWorth revisiting.',private_note:'never expose'}]);
 const token=(await db.query('insert into public.savefile_shares(user_id) values($1) returning token',[owner])).rows[0].token;
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
 assert.equal((await db.query('select * from public.savefile_shares')).rows.length,0);
 assert.equal((await db.query('update public.savefile_shares set enabled=false where user_id=$1 returning *',[owner])).rows.length,0);
 await assert.rejects(db.query('insert into public.savefile_shares(user_id) values($1)',[owner]));
 await db.exec('reset role;set role anon');
 await assert.rejects(db.query('select * from public.savefile_shares'));
 await assert.rejects(db.query('select * from public.savefile_games'));
 const shared=async t=>(await db.query('select public.savefile_shared_collection($1) as data',[t])).rows[0].data;
 assert.equal(await shared(other),null);assert.equal(await shared(null),null);
 let data=await shared(token);assert.equal(data.games[0].title,'My game');assert.equal(data.games[0].review,'A memorable world.\nWorth revisiting.');assert.equal(data.banner.logo,'https://example.com/logo.png');assert.equal(data.banner.media,undefined);assert.equal(data.games[0].private_note,undefined);assert.equal(data.user_id,undefined);
 await assert.rejects(db.query('update public.savefile_games set data=data'));
 await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 await assert.rejects(db.query("update public.savefile_games set data=jsonb_set(data,'{review}','123') where id=$1",[id]));
 await db.query("update public.savefile_games set data=jsonb_set(data,'{rating}','8') where id=$1",[id]);
 await db.exec('reset role;set role anon');assert.equal((await shared(token)).games[0].rating,8);
 await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.query('update public.savefile_shares set enabled=false where user_id=$1',[owner]);
 await db.exec('reset role;set role anon');assert.equal(await shared(token),null);
 }finally{await db.close()}
});
