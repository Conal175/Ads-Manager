import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveMediaLinks,groupMediaDays,searchText,validMediaIds,vnDate,verified,type MediaLink,type ReportAd,type MediaDay} from '../src/lib/media-workspace';
const catalog=[{id:1,creativeCode:'M223',productCode:'GI',mediaType:'video'},{id:2,creativeCode:'M217',productCode:'GI',mediaType:'video'}];
const link:MediaLink={media:1,account:'111',ad:'',video:'999',post:'',page:'',name:'',campaign:'',grp:'',state:'ready',message:'',source:'video'};
const ad:ReportAd={id:'22',account:'111',name:'GI_M223_1209_VID',videoId:'999',product:'GI',mediaType:'Video',objective:'Mua hàng',currency:'VND'};
test('exact account scoped Video ID links, name only never verified',()=>{
 const got=resolveMediaLinks([ad,{...ad,id:'23',account:'222'}],catalog,[link],[]);
 assert.equal(got.find(x=>x.ad==='22')?.source,'video');
 assert.equal(got.find(x=>x.ad==='23')?.source,'candidate');
 assert.equal(got.filter(x=>verified(x)&&x.ad).length,1);
});
test('conflicting ID and manual mapping do not attribute metrics',()=>{
 const got=resolveMediaLinks([ad],catalog,[link],[{account:'111',ad:'22',code:'M217'}]);
 assert.equal(got.filter(x=>x.ad==='22'&&verified(x)).length,0);
 assert.equal(got.filter(x=>x.ad==='22'&&x.source==='conflict').length,2);
});
test('manual link has explicit provenance; name mismatched product/type does not suggest',()=>{
 const a={...ad,videoId:''};
 assert.equal(resolveMediaLinks([a],catalog,[],[{account:'111',ad:'22',code:'M223'}])[0].source,'manual');
 assert.equal(resolveMediaLinks([{...a,product:'OTHER'}],catalog,[],[]).length,0);
 assert.equal(resolveMediaLinks([{...a,mediaType:'Ảnh'}],catalog,[],[]).length,0);
});
test('separate currency and result indicators; dedupe daily ad records; no missing-as-zero',()=>{
 const days:MediaDay[]=[{id:'22',account:'111',date:'2026-12-30',currency:'VND',indicator:'purchase',objective:'Mua hàng',spend:100,clicks:4,impressions:100,results:2},{id:'22',account:'111',date:'2026-12-31',currency:'VND',indicator:'purchase',objective:'Mua hàng',spend:50,clicks:2,impressions:100,results:null}];
 const links=resolveMediaLinks([ad],catalog,[link],[]);
 const x=groupMediaDays([...days,days[0]],links,'2026-12-30','2026-12-31')[0];
 assert.equal(x.spend,150);assert.equal(x.results,null);assert.equal(x.cpa,null);assert.equal(x.ctr,3);
 assert.equal(groupMediaDays(days,links,'2026-12-30','2026-12-30')[0].cpa,50);
 assert.equal(groupMediaDays(days,[{...links.find(x=>x.ad)!,source:'candidate'}],'2026-12-30','2026-12-31').length,0);
 assert.equal(groupMediaDays([{...days[0],indicator:'reach',objective:'Tiếp cận'}],links,'2026-12-30','2026-12-31')[0].results,null);
 assert.equal(groupMediaDays([days[0],{...days[1],currency:'USD'}],links,'2026-12-30','2026-12-31').length,2);
});
test('Vietnam time, accent insensitive search and capped unique bulk selections',()=>{
 assert.equal(vnDate(0,Date.parse('2026-12-31T18:00:00Z')),'2027-01-01');
 assert.equal(searchText('Đăng bài Giới Thiệu'),'dang bai gioi thieu');
 assert.equal(validMediaIds([1,2]),true);assert.equal(validMediaIds([1,1]),false);assert.equal(validMediaIds(Array.from({length:51},(_,i)=>i+1)),false);
});
test('a changed Meta Video ID invalidates stale Launcher evidence',()=>{
 const old={...link,source:'launcher' as const,ad:'22',video:'123'};
 const found=resolveMediaLinks([ad],catalog,[old],[]);
 assert(found.some(x=>x.source==='conflict'));
 assert(!found.some(x=>x.ad==='22'&&verified(x)));
});
