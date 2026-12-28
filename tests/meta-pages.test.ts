import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPageReader} from '../src/lib/meta-pages';

test('loads only listed page posts, keeps both tokens server side, ignores paging URLs',async()=>{
 const seen:string[]=[];
 const fake:typeof fetch=async(input,init)=>{
  const url=new URL(String(input));seen.push(url.pathname);
  assert.equal(url.hostname,'graph.facebook.com');assert(!url.search.includes('token='));assert.equal(init?.method,'GET');assert.equal(init?.redirect,'error');
  if(url.pathname.endsWith('/me/accounts')){assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer user-secret');return Response.json({data:[{id:'123',name:'Test',access_token:'page-secret'}],paging:{}});}
  if(url.pathname.endsWith('/123')) {assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer user-secret');return Response.json({id:'123',name:'Test',access_token:'page-secret'});}
  if(url.pathname.endsWith('/999')) return Response.json({id:'999',name:'Other'});
  assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer page-secret');
  return Response.json({data:[{id:'123_456',message:'Hi',comments:{data:[{id:'77',message:'Hello'}],paging:{next:'https://example.com/?access_token=page-secret'}}}],paging:{next:'https://example.com/?access_token=page-secret'}});
 };
 const reader=await createPageReader('user-secret','v24.0',fake);
 const pages=await reader.listPages();assert.deepEqual(pages.pages,[{id:'123',name:'Test'}]);
 const posts=await reader.listPosts('123');assert.equal(posts.posts[0].comments[0].message,'Hello');assert(posts.more);assert(posts.posts[0].moreComments);assert(!JSON.stringify({posts,pages}).includes('secret'));
 await assert.rejects(reader.listPosts('999'),/không cấp Page token/);assert(!seen.includes('/v24.0/999/posts'));
});
test('invalid IDs and upstream failures are safely handled',async()=>{
 const reader=await createPageReader('secret','v24.0',async()=>Response.json({error:{code:190,message:'secret'}},{status:400}));
 await assert.rejects(reader.listPosts('../me'),/không hợp lệ/);
 await assert.rejects(reader.listPages(),(error:unknown)=>error instanceof Error && !error.message.includes('secret'));
});

test('opens a directly authorized Page even when accounts list is empty',async()=>{
 const fake:typeof fetch=async(input)=>{const path=new URL(String(input)).pathname; if(path.endsWith('/me/accounts'))return Response.json({data:[]});if(path.endsWith('/123'))return Response.json({id:'123',name:'Test',access_token:'private'});return Response.json({data:[]});};
 const reader=await createPageReader('user','v24.0',fake);assert.deepEqual((await reader.listPages()).pages,[]);const result=await reader.listPosts('123');assert.equal(result.page.name,'Test');assert(!JSON.stringify(result).includes('private'));
});
test('reports safe stage and numeric error codes without returning upstream secrets',async()=>{
 const fake:typeof fetch=async(input)=>{const path=new URL(String(input)).pathname;if(path.endsWith('/123'))return Response.json({id:'123',name:'Test',access_token:'page-secret'});return Response.json({error:{code:10,error_subcode:33,message:'page-secret'}},{status:403});};
 const reader=await createPageReader('user-secret','v24.0',fake);
 await assert.rejects(reader.listPosts('123'),(e:any)=>e.stage==='posts'&&e.code===10&&e.subcode===33&&!JSON.stringify(e).includes('secret'));
});
test('dedicated Page token is bound to configured Page and does not enumerate user pages',async()=>{
 const calls:string[]=[];
 const fake:typeof fetch=async(input,init)=>{const path=new URL(String(input)).pathname;calls.push(path);assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer page-secret');if(path.endsWith('/me'))return Response.json({id:'123',name:'My Page'});if(path.endsWith('/123/posts'))return Response.json({data:[]});throw new Error('Unexpected request');};
 const reader=await createPageReader('page-secret','v24.0',fake,'123');
 assert.deepEqual(await reader.listPages(),{pages:[{id:'123',name:'My Page'}],more:false,unavailable:0});assert.equal((await reader.listPosts('123')).page.id,'123');
 await assert.rejects(reader.listPosts('999'),/một Trang/);assert(!calls.some(p=>p.includes('/me/accounts')));
 const mismatch=await createPageReader('user-secret','v24.0',async()=>Response.json({id:'456',name:'Person'}),'123');
 await assert.rejects(mismatch.listPages(),/không khớp/);
});
test('retries without comments when Meta refuses the combined post request',async()=>{
 const calls:string[]=[];
 const fetcher:typeof fetch=async(input)=>{const url=new URL(String(input));if(url.pathname.endsWith('/me'))return Response.json({id:'123',name:'Test'});const fields=url.searchParams.get('fields')||'';calls.push(fields);if(fields.includes('comments'))return Response.json({error:{code:10}},{status:403});return Response.json({data:[{id:'123_1',message:'Post'}]});};
 const reader=await createPageReader('page','v24.0',fetcher,'123');const data=await reader.listPosts('123');assert.equal(calls.filter(fields=>fields.includes('comments')).length,2);assert.equal(data.posts[0].message,'Post');assert.equal(data.posts[0].commentsAvailable,false);assert.deepEqual(data.unavailableFields,[{field:'comments',code:10}]);
});
test('preserves Meta error when even posts without comments are denied',async()=>{
 const fetcher:typeof fetch=async(input)=>new URL(String(input)).pathname.endsWith('/me')?Response.json({id:'123',name:'Test'}):Response.json({error:{code:10}},{status:403});
 const reader=await createPageReader('page','v24.0',fetcher,'123');await assert.rejects(reader.listPosts('123'),(e:any)=>e.code===10&&e.stage==='posts');
});

test('reports unavailable page entries without exposing tokens or treating them as an empty result',async()=>{
 const fake:typeof fetch=async()=>Response.json({data:[{id:'123',name:'Ready',access_token:'private'},{id:'456',name:'Missing token'},{name:'Incomplete'}]});
 const result=await (await createPageReader('secret','v24.0',fake)).listPages();
 assert.deepEqual(result,{pages:[{id:'123',name:'Ready'}],more:false,unavailable:2});
 assert(!JSON.stringify(result).includes('private'));
});

test('maps available post details and safely handles missing counts and unsafe URLs',async()=>{
 const fake:typeof fetch=async(input)=>new URL(String(input)).pathname.endsWith('/me') ? Response.json({id:'123',name:'Test'}) : Response.json({data:[{id:'123_1',message:'Hi',created_time:'2026-01-01',updated_time:'2026-01-02',permalink_url:'https://www.facebook.com/123/posts/1',full_picture:'javascript:alert(1)',shares:{count:0},reactions:{summary:{total_count:12}},comments:{data:[],summary:{total_count:3}},attachments:{data:[{type:'photo',title:'Image',url:'https://example.com/?access_token=secret'}]}}]});
 const post=(await (await createPageReader('page','v24.0',fake,'123')).listPosts('123')).posts[0];
 assert.equal(post.permalinkUrl,'https://www.facebook.com/123/posts/1');assert.equal(post.fullPicture,null);assert.equal(post.shares,0);assert.equal(post.reactions,12);assert.equal(post.commentCount,3);assert.equal(post.attachments[0].url,null);assert(!JSON.stringify(post).includes('secret'));
});
test('falls back to basic post and comments when optional fields are unsupported',async()=>{
 const fake:typeof fetch=async(input)=>{const url=new URL(String(input));if(url.pathname.endsWith('/me'))return Response.json({id:'123',name:'Test'});if(url.searchParams.get('fields')?.includes('permalink_url'))return Response.json({error:{code:100}},{status:400});return Response.json({data:[{id:'123_1',comments:{data:[]}}]});};
 const post=(await (await createPageReader('page','v24.0',fake,'123')).listPosts('123')).posts[0];assert.equal(post.permalinkUrl,null);assert.equal(post.reactions,null);assert(post.commentsAvailable);
});

test('reads media and nested attachments without leaking tokens or trusting external media hosts',async()=>{
 const fake:typeof fetch=async(input)=>new URL(String(input)).pathname.endsWith('/me')?Response.json({id:'123',name:'Test'}):Response.json({data:[{id:'123_1',full_picture:'https://scontent.fbcdn.net/pic.jpg',attachments:{data:[{type:'album',media:{image:{src:'https://scontent.fbcdn.net/cover.jpg'}},subattachments:{data:[{type:'photo',media:{image:{src:'https://scontent.fbcdn.net/one.jpg'}}},{type:'video',media:{source:'https://video.fbcdn.net/clip.mp4',image:{src:'https://evil.example/track'}}},{type:'video',media:{source:'https://video.fbcdn.net/clip.mp4?access_token=secret'}}],paging:{next:'https://example.com'}}}]}}]});
 const post=(await (await createPageReader('page','v24.0',fake,'123')).listPosts('123')).posts[0];
 assert.equal(post.attachments[0].children[0].imageUrl,'https://scontent.fbcdn.net/one.jpg');assert.equal(post.attachments[0].children[1].videoUrl,'https://video.fbcdn.net/clip.mp4');assert.equal(post.attachments[0].children[1].imageUrl,null);assert.equal(post.attachments[0].children[2].videoUrl,null);assert(post.attachments[0].moreChildren);assert(!JSON.stringify(post).includes('secret'));
});

test('isolates failures and joins independent detail responses by post ID',async()=>{
 const fake:typeof fetch=async(input)=>{const url=new URL(String(input));if(url.pathname.endsWith('/me'))return Response.json({id:'123',name:'Test'});const fields=url.searchParams.get('fields')||'';
  if(fields==='id,message,created_time')return Response.json({data:[{id:'123_1',message:'First'},{id:'123_2',message:'Second'}]});
  if(fields.includes('reactions')||fields.includes('comments'))return Response.json({error:{code:10,message:'private token'}},{status:403});
  if(fields.includes('permalink_url'))return Response.json({data:[{id:'123_2',permalink_url:'https://www.facebook.com/second'},{id:'123_1',permalink_url:'https://www.facebook.com/first'}]});
  if(fields.includes('attachments'))return Response.json({data:[{id:'123_1',attachments:{data:[{type:'photo',media:{image:{src:'https://scontent.fbcdn.net/img.jpg'}}}]}}]});
  return Response.json({data:[]});};
 const result=await (await createPageReader('page','v24.0',fake,'123')).listPosts('123');
 assert.equal(result.posts[0].permalinkUrl,'https://www.facebook.com/first');assert.equal(result.posts[1].permalinkUrl,'https://www.facebook.com/second');assert.equal(result.posts[0].attachments[0].imageUrl,'https://scontent.fbcdn.net/img.jpg');assert(result.unavailableFields.some(e=>e.field==='reactions'&&e.code===10));assert(result.unavailableFields.some(e=>e.field==='comments'&&e.code===10));assert(!JSON.stringify(result).includes('private token'));
});

test('post summaries paginate without fetching optional fields or exposing page token',async()=>{
 const urls:string[]=[];const f:typeof fetch=async(input)=>{const u=new URL(String(input));urls.push(u.toString());if(u.pathname.endsWith('/123'))return Response.json({id:'123',name:'Page',access_token:'private-token'});if(u.searchParams.get('after')==='next')return Response.json({data:[{id:'123_2',message:'two'}]});return Response.json({data:[{id:'123_1',message:'one',created_time:'2026-01-01'}],paging:{next:'https://ignored',cursors:{after:'next'}}});};
 const reader=await createPageReader('read-token','v24.0',f);const result=await reader.listPostSummaries('123');assert.equal(result.posts.length,2);assert.equal(result.more,false);assert.equal(result.skipped,0);assert(!JSON.stringify(result).includes('private-token'));assert.equal(urls.length,3);
});
