import {adKey,validMediaIds,type MediaLink} from './media-workspace';
type Query=(sql:string,args?:unknown[])=>Promise<{rows:Record<string,unknown>[];rowCount:number|null}>;
type Result={status:number;data:Record<string,unknown>};
const fail=(status:number,error:string):Result=>({status,data:{error}});
const ok=(data:Record<string,unknown>={ok:true}):Result=>({status:200,data});
const lifecycles=new Set(['cho_test','dang_chay','winning','bao_hoa']);
type Labels={ids:number[];lifecycleStatus?:string;hookAngle?:string;tags?:string[]};
export function mediaLabels(body:Record<string,unknown>):Labels|null{
 const {ids,lifecycleStatus,hookAngle,tags}=body;
 if(!validMediaIds(ids)||lifecycleStatus!==undefined&&(typeof lifecycleStatus!=='string'||!lifecycles.has(lifecycleStatus))||hookAngle!==undefined&&(typeof hookAngle!=='string'||hookAngle.length>2000)||tags!==undefined&&(!Array.isArray(tags)||tags.length>12||tags.some(t=>typeof t!=='string'||!t.trim()||t.length>50))||lifecycleStatus===undefined&&hookAngle===undefined&&tags===undefined)return null;
 return {ids,lifecycleStatus:lifecycleStatus as string|undefined,hookAngle:hookAngle as string|undefined,tags:tags===undefined?undefined:[...new Set((tags as string[]).map(t=>t.trim()))]};
}
export async function writeMediaLabels(query:Query,b:Labels):Promise<Result>{
 try{
  await query('begin');
  const found=await query('select id from creatives where id=any($1::int[]) for update',[b.ids]);
  if(found.rowCount!==b.ids.length){await query('rollback');return fail(409,'Có Media không còn tồn tại.')}
  if(b.lifecycleStatus!==undefined||b.hookAngle!==undefined)await query('update creatives set lifecycle_status=coalesce($2,lifecycle_status),hook_angle=coalesce($3,hook_angle) where id=any($1::int[])',[b.ids,b.lifecycleStatus??null,b.hookAngle??null]);
  if(b.tags!==undefined)await query("insert into ops_records(kind,scope,ref,data) select 'media_labels','shared',id::text,$2::jsonb from unnest($1::int[]) id on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()",[b.ids,JSON.stringify({tags:b.tags})]);
  await query('commit');return ok({ok:true,count:b.ids.length});
 }catch(e){await query('rollback');throw e}
}
export async function writeMediaReview(query:Query,actor:string,b:Record<string,unknown>,load:()=>Promise<MediaLink[]>):Promise<Result>{
 const {media,account,ad,reviewKey,action}=b;
 if((action!=='confirm'&&action!=='revoke')||b.confirm!==true||typeof media!=='number'||!Number.isSafeInteger(media)||media<=0||typeof account!=='string'||!/^\d+$/.test(account)||typeof ad!=='string'||!/^\d+$/.test(ad)||typeof reviewKey!=='string'||!reviewKey||reviewKey.length>512)return fail(400,'Cần xác nhận và danh tính quảng cáo hợp lệ.');
 const usage=await load(),key=adKey(account,ad),link=usage.find(l=>l.media===media&&l.account===account&&l.ad===ad);
 if(action==='revoke'){
  if(!link||link.confirmationKey!==reviewKey)return fail(409,'Xác nhận đã thay đổi. Tải lại lịch sử.');
  const deleted=await query("delete from ops_records where kind='media_link_review' and scope=$1 and ref=$2 and data->>'reviewKey'=$3 returning ref",[actor,key,reviewKey]);
  return deleted.rowCount?ok():fail(409,'Xác nhận không còn tồn tại. Tải lại lịch sử.');
 }
 if(!link||link.source!=='candidate'||link.reviewKey!==reviewKey)return fail(409,'Ứng viên đã thay đổi hoặc có xung đột. Tải lại lịch sử.');
 const {rows:[item]}=await query('select creative_code as code from creatives where id=$1',[media]);
 if(typeof item?.code!=='string'||!/^M\d+$/.test(item.code))return fail(409,'Không tìm thấy mã Media.');
 const inserted=await query("insert into ops_records(kind,scope,ref,data) values('media_link_review',$1,$2,$3) on conflict(kind,scope,ref) do nothing returning ref",[actor,key,JSON.stringify({account,ad,media,code:item.code,reviewKey,confirmedBy:actor,confirmedAt:new Date().toISOString()})]);
 return inserted.rowCount?ok():fail(409,'Quảng cáo đã có xác nhận. Tải lại lịch sử.');
}
