import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('Postgres schema: CRUD, private ownership, constraints, and duplicate protection',async()=>{
 const db=new PGlite();try{
 await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;create publication supabase_realtime;`);
 await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
 const u1='00000000-0000-4000-8000-000000000001',u2='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003';
 await db.query('insert into auth.users values ($1),($2)',[u1,u2]);await db.exec(`set role authenticated;`);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u1]);
 const game={id,title:'Test game',poster:'',developer:'Test studio',release:'2020-01-01',genre:'Adventure',synopsis:'A test',status:'playing',rating:null,rawgId:123};
 await db.query('insert into public.savefile_games(id,user_id,data) values($1,$2,$3)',[id,u1,JSON.stringify(game)]);
 assert.equal((await db.query('select * from public.savefile_games')).rows.length,1);
 await db.query("update public.savefile_games set data=jsonb_set(data,'{rating}','9.5') where id=$1",[id]);
 assert.equal((await db.query('select data from public.savefile_games')).rows[0].data.rating,9.5);
 await assert.rejects(db.query("update public.savefile_games set data=jsonb_set(data,'{rating}','11') where id=$1",[id]));
 const id2='00000000-0000-4000-8000-000000000004';await assert.rejects(db.query('insert into public.savefile_games values($1,$2,$3,now())',[id2,u1,JSON.stringify({...game,id:id2})]));
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u2]);assert.equal((await db.query('select * from public.savefile_games')).rows.length,0);
 assert.equal((await db.query('delete from public.savefile_games where id=$1 returning id',[id])).rows.length,0);
 await assert.rejects(db.query('insert into public.savefile_games(id,user_id,data) values($1,$2,$3)',[id2,u1,JSON.stringify({...game,id:id2,rawgId:124})]));
 await db.exec('reset role;set role anon;');await assert.rejects(db.query('select * from public.savefile_games'));
 await db.exec('reset role;set role authenticated;');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u1]);await db.query('delete from public.savefile_games where id=$1',[id]);assert.equal((await db.query('select * from public.savefile_games')).rows.length,0);
 }finally{await db.close()}
});
