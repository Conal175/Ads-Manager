import {historyWindow} from '@/lib/report-history';
import {pool} from '@/db';
import {deliver} from '@/lib/comment-service';
import {liveReport} from '@/lib/ops-server';
import {dispatchTelegramAlert} from '@/lib/telegram';
export const maxDuration=60;
export async function GET(req:Request){
 if(!process.env.CRON_SECRET||req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response(null,{status:403});
 const start=Date.now();
 await pool.query("delete from public.ops_records where kind='report_day' and right(ref,10)<$1",[historyWindow().since]).catch(()=>console.warn('Daily report maintenance deferred'));
 // Only regenerable cache rows. Leave report_latest, preferences, audit and saved evaluations intact.
 await pool.query("delete from public.ops_records where kind in ('creative_media','snapshot','delivery_state') and updated_at < now()-interval '90 days'").catch(()=>console.warn('Cache maintenance deferred'));
 const jobs=await pool.query("select scope,ref from public.ops_records where kind='comment' and data->>'state'='queued' and (data->>'when')::timestamptz<=now() order by updated_at limit 10");
 for(const job of jobs.rows){if(Date.now()-start>35000)break;await deliver(job.scope,job.ref)}
 const yesterday=new Date(Date.now()-17*3600000).toISOString().slice(0,10);
 const accounts=await pool.query("select scope,data from public.ops_records where kind='schedule' and data->>'active'='true' and coalesce(data->>'last','')<>$1 order by updated_at limit 5",[yesterday]);
 for(const {scope,data} of accounts.rows){
  if(Date.now()-start>35000)break;
  try{
   const {lines}=await liveReport(scope,yesterday,yesterday);
   if(data.notify){const delivery=await dispatchTelegramAlert({streamType:'realtime',alertCategory:'daily_summary',title:'Quảng cáo '+yesterday,body:'TKQC '+scope+' · '+lines.length+' quảng cáo · '+lines.filter(r=>r.objective).length+' đã xác định loại kết quả',deepLinkPath:'/ad-accounts/evaluation',dedupKey:'daily-'+scope+yesterday,dedupWindowMinutes:1440});if(!delivery.skipped&&delivery.alert?.deliveryStatus!=='sent')throw Error('delivery')}
   await pool.query("update public.ops_records set data=data||$2::jsonb,updated_at=now() where kind='schedule' and scope=$1",[scope,JSON.stringify({last:yesterday,error:false})]);
  }catch{await pool.query("update public.ops_records set data=data||'{\"error\":true}'::jsonb,updated_at=now() where kind='schedule' and scope=$1",[scope])}
 }
 return Response.json({ok:true});
}
