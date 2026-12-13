import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import {validateGame} from '../src/validate.mjs'
const owner='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1',member='00000000-0000-4000-8000-000000000002',game='00000000-0000-4000-8000-000000000003'
const data={id:game,title:'Example',poster:'',developer:'',release:'',genre:'',synopsis:'',status:'wishlist',rating:null,notes:'private',shelf:'Weekend',favorite:true}
test('Archive backup and private metadata validation',()=>{
 for(const status of ['backlog','wishlist','playing','completed','hold'])validateGame({...data,status})
 assert.throws(()=>validateGame({...data,notes:'x'.repeat(5001)}))
})
test('Archive access, publication and owner-only moderation',async()=>{
 const db=new PGlite()
 try{
 await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;create table auth.users(id uuid primary key,created_at timestamptz default now());create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,private to authenticated;create function private.sf_active() returns boolean language sql stable as $$select true$$;create publication supabase_realtime;
 create table sf_profiles(id uuid primary key,username text);
 create table screenfile_titles(id uuid);create table savefile_posts(id uuid);create table savefile_updates(id uuid);
 insert into auth.users(id) values ('${owner}'),('${member}');insert into sf_profiles values('${member}','player');grant select on sf_profiles to authenticated;`)
 for(const name of ['schema','migrations/20261213080000_archive','migrations/20261213080100_game_lists'])await db.exec(await readFile('supabase/'+name+'.sql','utf8'))
 const login=async id=>db.exec("reset role;set role authenticated;select set_config('request.jwt.claim.sub','"+id+"',false)")
 await login(member)
 await db.query('insert into savefile_games(id,user_id,data) values($1,$2,$3)',[game,member,data])
 await db.exec(`insert into sf_events(game) values('${game}'); insert into sf_people(handle,name,bio,avatar) values('player','Player','','');insert into sf_entries(game,title,poster,review,shelf) values('${game}','Example','','Great','Weekend')`)
 assert.equal((await db.query('select sf_overview() as n')).rows[0].n,null)
 assert.equal((await db.query('delete from sf_catalog returning id')).rows.length,0)
 await db.exec('reset role;set role anon')
 assert.equal((await db.query('select * from sf_entries')).rows[0].review,'Great')
 await assert.rejects(db.query('select * from sf_events'))
 await assert.rejects(db.query('select * from savefile_games'))
 await login(owner)
 assert.equal((await db.query('select * from sf_events')).rows.length,0)
 await db.exec('update sf_rules set publishing=false;delete from sf_entries')
 assert.ok((await db.query('select * from sf_log')).rows.length>=2)
 await login(member)
 assert.equal((await db.query('select data from savefile_games')).rows[0].data.notes,'private')
 await assert.rejects(db.exec(`insert into sf_entries(game,title,poster,review,shelf) values('${game}','Example','','Great','Weekend')`))
 }finally{await db.close()}
})
