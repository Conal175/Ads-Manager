// Isolated PostgreSQL + fake auth only. No Drive, Sheets, AI or Meta calls.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
const base='http://127.0.0.1:3117',actor='18ef842a-05b7-4dc6-bb87-742408c33511',account='999001',ad='999002';
const db=new pg.Pool({connectionString:'postgresql://user@127.0.0.1:55432/ads_manager_integration_test'});
const session={access_token:'fake-test-access-token',refresh_token:'fake-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user:{id:actor}};
const headers={cookie:'sb-127-auth-token=base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),origin:base,'content-type':'application/json'};
const call=async(path,method='GET',body,override={})=>{const r=await fetch(base+path,{method,headers:{...headers,...override},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()}};
after(()=>db.end());
test('Media workspace HTTP on isolated database: permission, bulk edit, review, change detection and AI readiness',async()=>{
 const marker=await db.query('select id,current_database() db from public.integration_test_marker');
 assert.deepEqual(marker.rows,[{id:'local-only-test-database',db:'ads_manager_integration_test'}]);
 assert.equal((await call('/api/auth/me')).data.role,'admin');
 const {rows:[product]}=await db.query("insert into products(code,name) values('LOCAL_MEDIA_TEST','Fixture') returning id");
 let id;
 try{
  const {rows:[media]}=await db.query("insert into creatives(creative_code,product_id,drive_file_id,drive_folder_path,file_name) values('M999999',$1,'local-media-fixture','LOCAL_MEDIA_TEST','M999999.mp4') returning id",[product.id]);id=media.id;
  const date=new Date().toISOString().slice(0,10);
  const row={id:ad,account,name:'LOCAL_MEDIA_TEST_M999999_VID',product:'LOCAL_MEDIA_TEST',mediaType:'Video',videoId:'999003',creativeId:'999004',postId:'999005_999006',currency:'VND',objective:'Mua hàng',indicator:'purchase',spend:100,revenue:200,results:1};
  const save=async r=>db.query("insert into ops_records(kind,scope,ref,data) values('report_latest',$1,$2,$3) on conflict(kind,scope,ref) do update set data=excluded.data",[account,actor,JSON.stringify({since:date,until:date,lines:[r]})]);
  await save(row);
  const get=async()=>{const r=await call('/api/creatives/workspace');assert.equal(r.status,200,JSON.stringify(r.data));return r.data.usage.find(l=>l.media===id&&l.ad===ad)};
  const candidate=await get();assert.equal(candidate.source,'candidate');assert(candidate.reviewKey);
  const body={action:'confirm',confirm:true,media:id,account,ad,reviewKey:candidate.reviewKey};
  assert.equal((await call('/api/creatives/workspace','PATCH',body,{origin:'http://attacker.invalid'})).status,403);
  assert.equal((await call('/api/creatives/workspace','PATCH',{...body,confirm:false})).status,400);
  assert.equal((await call('/api/creatives/workspace','PATCH',body)).status,200);
  assert.equal((await get()).source,'manual');
  await save({...row,videoId:'999007'});
  const conflict=await get();assert.equal(conflict.source,'conflict');
  assert.equal((await call('/api/creatives/workspace','PATCH',{...body,action:'revoke'})).status,200);
  assert.equal((await get()).source,'candidate');
  assert.equal((await call('/api/creatives/workspace','PATCH',{ids:[id],lifecycleStatus:'winning',tags:['test']})).status,200);
  assert.equal((await db.query('select lifecycle_status from creatives where id=$1',[id])).rows[0].lifecycle_status,'winning');
  assert.equal((await call('/api/creatives/workspace','PATCH',{ids:[id,id],hookAngle:'invalid'})).status,400);
  assert.equal((await call('/api/creatives/'+id+'/analyze')).status,200);
  assert.equal((await call('/api/creatives/'+id+'/analyze','POST',{confirm:false})).status,400);
 }finally{
  // Marker above guarantees this fixture only operates on the isolated test database.
  await db.query("delete from ops_records where (kind='report_latest' and scope=$1 and ref=$2) or (kind='media_link_review' and scope=$2 and ref=$3) or (kind='media_labels' and scope='shared' and ref=$4)",[account,actor,account+':'+ad,String(id)]);
  await db.query('delete from products where id=$1',[product.id]);
 }
});
