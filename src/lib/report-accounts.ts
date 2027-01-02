import {graphAds,validId} from './meta-ad-management';
import {validCursor} from './meta-insights';
export async function listAccounts(grants:string[],admin:boolean,read=graphAds){
 const allowed=new Set(grants.filter(validId)),names=new Map<string,string>();
 const info=new Map<string,{status:number;zone:string}>();
 const seen=new Set<string>();
 let after='',partial=false;
 try{
  do{
   const params:Record<string,string>={fields:'account_id,id,name,account_status,timezone_name',limit:'100'};
   if(after)params.after=after;
   const page=await read(process.env.META_READ_ACCESS_TOKEN||'',process.env.META_GRAPH_API_VERSION||'v24.0','me/adaccounts',params);
   if(!Array.isArray(page.data))throw Error();
   for(const item of page.data){
    const id=String(item.account_id||item.id||'').replace(/^act_/,'');
    if(validId(id)&&(admin||allowed.has(id))){names.set(id,String(item.name||id));info.set(id,{status:Number(item.account_status)||0,zone:String(item.timezone_name||'')})}
   }
   const paging=page.paging as {next?:string;cursors?:{after?:string}}|undefined;
   if(!paging?.next)break;
   const cursor=paging.cursors?.after;
   if(!validCursor(cursor)||seen.has(cursor))throw Error();
   seen.add(cursor);after=cursor;
  }while(after);
 }catch{partial=true}
 for(const id of allowed)if(!names.has(id))names.set(id,id);
 return {accounts:Array.from(names,([id,name])=>({id,name,...info.get(id)})),partial};
}
