import {pool} from '@/db';
import {send} from '@vercel/queue';

export const statusQuery=`select
 coalesce((select (data->>'daily')::int from public.ops_records where kind='seed_control' and scope=$1 and ref='daily'),20) daily,
 coalesce((select (data->>'paused')::boolean from public.ops_records where kind='seed_control' and scope=$1 and ref='pause'),false) paused,
 coalesce((select (data->>'paused')::boolean from public.ops_records where kind='seed_control' and scope='*' and ref='pause'),false) stopped,
 count(*)::int used
 from public.ops_records where kind='comment' and scope=$1 and data->>'operation'='send'
 and data->>'state' in ('done','sending','verify')
 and updated_at >= (date_trunc('day',now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh')`;
export type Limits={paused:boolean;stopped:boolean;daily:number;used:number};
export const blocked=(s:Limits)=>s.paused||s.stopped||s.used>=s.daily;
export async function limits(page:string):Promise<Limits>{
 return (await pool.query(statusQuery,[page])).rows[0];
}
export type Wake={page:string;ref:string;batch:string};
export async function wake(job:Wake,seconds:number){
 await send('seed-wakeup',job,{delaySeconds:Math.max(5,Math.min(43200,Math.ceil(seconds))),retentionSeconds:172800});
}
