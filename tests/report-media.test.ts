import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocation,formatOf,objectiveOf,mediaUrl,creativeMedia} from '../src/lib/report-media';
import {reportLine} from '../src/lib/meta-report';
test('spend by media and goal conserves total and isolates unknowns',()=>{
 const rows=[reportLine({optimization_goal:'CONVERSATIONS',spend:'60',mediaType:'Ảnh'}),reportLine({custom_event_type:'PURCHASE',spend:'30',videoId:'42'}),reportLine({spend:'10',ad_name:'GI_VID'}),reportLine({})];
 for(const group of [objectiveOf,formatOf]){
 const a=allocation(rows,group);
 assert.equal(a.total,100);assert.equal(a.missing,1);assert.deepEqual(a.parts.map(x=>x.percent),[60,30,10]);
 assert.equal(a.parts[2].label,'Chưa rõ');
 }
 assert.equal(objectiveOf(rows[0]),'Tin nhắn');assert.equal(objectiveOf(rows[1]),'Chuyển đổi');
});
test('Meta media parser ignores untrusted URLs and separates dynamic creatives',()=>{
 assert.equal(mediaUrl('https://fbcdn.net.invalid/a'),'');
 assert.equal(mediaUrl('https://a.fbcdn.net/x?access_token=test'),'');
 assert.equal(creativeMedia({image_hash:'a'}).mediaType,'Ảnh');
 assert.equal(creativeMedia({asset_feed_spec:{videos:[{video_id:'21'}],images:[{}]}}).mediaType,'Hỗn hợp');
 assert.equal(creativeMedia({video_id:'123',thumbnail_url:'https://s.fbcdn.net/t'}).thumbnail,'https://s.fbcdn.net/t');
});
