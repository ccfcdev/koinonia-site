// Run in isolation with PGlite on NODE_PATH. Emulate the existing auth and storage schemas.
const {PGlite} = require('@electric-sql/pglite');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sql = fs.readFileSync(__dirname+'/../migrations/20261219055006_koi26_stories.sql','utf8');
const a='11111111-1111-4111-8111-111111111111', b='22222222-2222-4222-8222-222222222222';
async function run(){
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create function storage.allow_only_operation(op text) returns boolean language sql as
      $$ select current_setting('test.operation',true) = op $$;
    set test.operation='storage.object.get_authenticated';
    create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
    create function public.current_role() returns text language sql as $$ select current_setting('test.role',true) $$;
    create table public.profiles(id uuid primary key);
    insert into profiles values ('${a}'),('${b}');
    create view member_cards as select id from profiles;
    create table storage.buckets(id text,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text, owner_id text default auth.uid()::text,metadata jsonb);
    alter table storage.objects enable row level security;
    grant usage on schema auth,storage to anon,authenticated;
    grant select on member_cards to anon,authenticated;
    grant select,insert,delete on storage.objects to anon,authenticated;
  `);
  await db.exec(sql);
  await db.exec(fs.readFileSync(__dirname+'/../migrations/20261219101606_koi26_story_download_compatibility.sql','utf8'));
  const day = async n => db.exec(`reset role; create or replace function public.k26_day() returns int language sql as $$ select ${n} $$; set role anon;`);
  const count = async table => (await db.query('select 1 from '+table)).rows.length;
  const denied = promise => assert.rejects(promise,{code:'42501'});
  const post = (d,id,key,ext) => db.query(
    'insert into k26_stories(day,id,removal_key,media_path,body,session_start) values($1,$2,$3,$4,$5,$6)',
    [d,id,key,ext ? d+'/'+id+'.'+ext : null,'Live','09:30']);
  const upload = (d,id,ext,type) => db.query(
    "insert into storage.objects(bucket_id,name,metadata) values('k26-stories',$1,$2)",[d+'/'+id+'.'+ext,JSON.stringify({mimetype:type})]);
  const action = async (id,key,withdraw=false) => (await db.query(
    'select public.k26_story_action($1,$2,$3) as ok',[id,key,withdraw])).rows[0].ok;
  const key1=crypto.randomUUID(),key2=crypto.randomUUID();
  for(const n of [0,4]){
    await day(n);
    await denied(post(2,a,key1,'jpg'));
    await denied(upload(2,a,'jpg','image/jpeg'));
  }
  await day(2);
  await denied(db.query('select removal_key from k26_stories'));
  await denied(post(1,a,key1,'jpg'));
  await denied(upload(2,a,'jpg','image/jpeg'));
  await post(2,a,key1,'jpg');
  assert.equal(await action(a,key1),false);
  await upload(2,a,'jpg','image/jpeg');
  assert.equal(await count('storage.objects'),0);
  assert.equal(await count('k26_stories'),0);
  assert.equal(await action(a,key2),false);
  assert.equal(await action(a,key1),true);
  assert.equal(await count('storage.objects'),1);
  await denied(upload(2,a,'jpg','image/jpeg'));
  assert.equal((await db.query('select session_start from k26_stories')).rows[0].session_start,'09:30');
  await post(2,b,key2,'mp4');
  await upload(2,b,'mp4','video/mp4');
  assert.equal(await action(b,key2),true);
  await denied(db.exec('delete from k26_stories'));
  await db.exec('delete from storage.objects');
  assert.equal(await count('k26_stories'),2);
  assert.equal(await count('storage.objects'),2);
  for (const operation of ['storage.object.get_authenticated','object.get_authenticated_info']) {
    await db.query("select set_config('test.operation',$1,false)",[operation]);
    for (const n of [0,1,3,4,10,11,100]) {
      await day(n);
      const visible = n >= 2 && n <= 10 ? 2 : 0;
      assert.equal(await count('k26_stories'),visible);
      assert.equal(await count('storage.objects'),visible);
    }
    await db.exec(`set role authenticated; set test.uid='${a}'; set test.role='guest'`);
    assert.equal(await count('k26_stories'),0);
    assert.equal(await count('storage.objects'),0);
    await db.exec("set test.role='member'");
    assert.equal(await count('k26_stories'),2);
    assert.equal(await count('storage.objects'),2);
  }
  await db.exec(`set test.uid='${crypto.randomUUID()}'`);
  assert.equal(await count('storage.objects'),0);
  await day(2);
  await db.exec("set test.operation='storage.object.sign'");
  assert.equal(await count('storage.objects'),0);
  await db.exec("set test.operation='storage.object.get_authenticated'");
  assert.equal(await action(a,key2,true),false);
  assert.equal(await action(a,null,true),false);
  assert.equal(await action(a,key1,true),true);
  assert.equal(await count('k26_stories'),1);
  assert.equal(await count('storage.objects'),1);
  await assert.rejects(post(2,a,key2,'jpg'),{code:'23505'});
  await assert.rejects(action(a,key1),{code:'23514'});
  const c=crypto.randomUUID();
  await post(2,c,key1,null);
  assert.equal(await action(c,key1),true);
  await db.exec("set role authenticated; set test.role='leader'");
  assert.equal(await action(b,null,true),true);
  assert.equal(await action(c,null,true),true);
  await db.exec('set role anon');
  assert.equal(await count('k26_stories'),0);
  await db.close();
  console.log('Koi 26 local PostgreSQL checks passed');
}
run().catch(e=>{console.error(e.stack,e.actual);process.exit(1)});
