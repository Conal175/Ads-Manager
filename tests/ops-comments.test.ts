import test from 'node:test';
import assert from 'node:assert/strict';
test('Page comment delivery checks post and parent, claims once and never retries unknown outcomes',async t=>{
 process.env.DATABASE_URL='postgres://user:password@localhost/mock';
 process.env.META_PAGE_ID='11';
 process.env.META_PAGE_ACCESS_TOKEN='mock';
 process.env.META_GRAPH_API_VERSION='v24.0';
 const {deliver,postOwned}=await import('../src/lib/comment-service');
 const {pool}=await import('../src/db');
 assert.ok(postOwned('11','11_22'));assert.ok(!postOwned('11','111_22'));
 let claimed=false,writes=0,parent='11_22',state='',unknown=false;
 let commits=0;
 t.mock.method(pool,'connect',async()=>({release:()=>{},query:async(sql:string)=>{
  if(sql.includes('count(*)::int used'))return {rows:[{paused:false,stopped:false,daily:20,used:0}]};
  if(sql==='commit'){commits++;return {rows:[]}}
  if(sql.startsWith('update')){
   if(claimed)return {rowCount:0};
   claimed=true;
   return {rowCount:1,rows:[{data:{post:'11_22',comment:'22_33',operation:'send',message:'test'}}]};
  }
  return {rows:[]};
 }}));
 t.mock.method(pool,'query',async(_sql:string,params:string[])=>{state=JSON.parse(params[3]).state;return {rowCount:1}});
 t.mock.method(globalThis,'fetch',async(url:URL,options:RequestInit)=>{
  if(options.method==='POST'){
   assert.equal(url.pathname,'/v24.0/22_33/comments');writes++;
   if(unknown)throw Error();
   return Response.json({id:'44'});
  }
  if(url.pathname.endsWith('/me'))return Response.json({id:'11',name:'Page'});
  if(url.pathname.endsWith('/11_22'))return Response.json({id:'11_22',from:{id:'11'}});
  return Response.json({id:'22_33',object:{id:parent}});
 });
 assert.equal(await deliver('11','job'),true);assert.equal(state,'done');
 assert.equal(await deliver('11','job'),false);assert.equal(writes,1);
 claimed=false;parent='11_99';
 assert.equal(await deliver('11','other'),false);assert.equal(writes,1);
 claimed=false;unknown=true;parent='11_22';
 assert.equal(await deliver('11','unknown'),false);assert.equal(state,'verify');
 assert.equal(await deliver('11','unknown'),false);assert.equal(writes,2);assert.equal(commits,5);
});
