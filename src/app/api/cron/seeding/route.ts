import {handleCallback} from '@vercel/queue';
import {pool} from '@/db';
import {deliver} from '@/lib/comment-service';
import {limits,wake,type Wake} from '@/lib/seed-control';
export const maxDuration=60;
export const POST=handleCallback<Wake>(async job=>{
 const {page,ref,batch}=job;
 const pending=async()=> (await pool.query(`select data->>'when' as due from public.ops_records where kind='comment' and scope=$1 and ref=$2
  and data->>'channel'='seed2' and data->>'operation'='send' and data->>'state'='queued' and data->>'batch'=$3`,[page,ref,batch])).rows[0];
 const row=await pending();
 if(!row)return;
 const seconds=(Date.parse(row.due)-Date.now())/1000;
 if(seconds>0)return wake(job,seconds);
 const s=await limits(page);
 if(s.paused||s.stopped)return wake(job,300);
 if(s.used>=s.daily)return wake(job,Math.min(900,86400-((Math.floor(Date.now()/1000)+25200)%86400)));
 await deliver(page,ref,batch);
 if(await pending())await wake(job,60);
});
