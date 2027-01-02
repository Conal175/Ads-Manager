import {authorizeApi} from '@/lib/auth/server';
import {pool} from '@/db';
import {validId} from '@/lib/meta-ad-management';
export async function POST(req:Request){
 const denied=await authorizeApi('admin',true);if(denied)return denied;
 try{
  const {name,page,text}=await req.json();
  if(!validId(page)||typeof name!=='string'||!name.trim()||name.length>100||typeof text!=='string'||!text.trim()||text.length>1000)throw Error();
  const result=await pool.query(`insert into public.ad_presets(preset_type,code,name,config_json) values('message',$1,$2,$3) returning id,preset_type as "presetType",code,name,config_json as "configJson"`,['msg_'+crypto.randomUUID(),name.trim(),JSON.stringify({pageMetaId:page,greeting:text.trim()})]);
  return Response.json(result.rows[0]);
 }catch{return Response.json({error:'Kiểm tra tên mẫu và lời chào.'},{status:400})}
}
