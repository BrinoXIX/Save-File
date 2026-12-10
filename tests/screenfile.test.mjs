import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('ScreenFile ownership, duplicate handling and validation',async()=>{const db=new PGlite();try{
await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;`);
await db.exec(await readFile(new URL('../supabase/screenfile.sql',import.meta.url),'utf8'));
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';await db.query('insert into auth.users(id) values($1),($2)',[owner,other]);await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
const row=(await db.query("insert into screenfile_titles(user_id,kind,title,tmdb_id) values($1,'movie','Example',123) returning *",[owner])).rows[0];assert.equal(row.status,'watchlist');
await assert.rejects(db.query("insert into screenfile_titles(user_id,kind,title,tmdb_id) values($1,'movie','Duplicate',123)",[owner]));
await db.query("insert into screenfile_titles(user_id,kind,title,tmdb_id) values($1,'tv','Same ID different type',123)",[owner]);
for(const update of ["rating=11","status='unknown'","poster='javascript:alert(1)'","season=0","title=' '"])await assert.rejects(db.query(`update screenfile_titles set ${update} where id=$1`,[row.id]));
await assert.rejects(db.query('update screenfile_titles set user_id=$1 where id=$2',[other,row.id]));
await db.query("update screenfile_titles set rating=9.5,review='Loved it',status='completed' where id=$1",[row.id]);assert.equal((await db.query('select review from screenfile_titles where id=$1',[row.id])).rows[0].review,'Loved it');
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);assert.equal((await db.query('select * from screenfile_titles')).rows.length,0);assert.equal((await db.query('delete from screenfile_titles where id=$1 returning id',[row.id])).rows.length,0);await assert.rejects(db.query("insert into screenfile_titles(user_id,kind,title) values($1,'movie','Unauthorized')",[owner]));
await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from screenfile_titles'));
}finally{await db.close()}});
