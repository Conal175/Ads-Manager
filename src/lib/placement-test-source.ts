import {pool} from '@/db';
import {authClient} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';

export async function testActor(){
 const client=await authClient();
 const identity=await resolveIdentity(client);
 const {data:{user},error}=await client.auth.getUser();
 return !error&&user&&identity.authenticated&&identity.role==='admin'?user.id:null;
}
export async function pairs(actor:string){
 return (await pool.query(`select a.id as first_id,a.plan as first_plan,a.campaign_id,a.account_id,
 b.id as second_id,b.plan as second_plan from public.meta_post_ad_requests a
 join lateral (select id,plan from public.meta_post_ad_requests s
 where s.actor_id=a.actor_id and s.account_id=a.account_id and s.status='review'
 and s.plan#>>'{batch,campaign}'=a.plan#>>'{batch,campaign}'
 and s.plan#>>'{batch,group}'<>a.plan#>>'{batch,group}'
 and s.plan->>'adName'=a.plan->>'adName' and s.plan->>'objective'=a.plan->>'objective'
 and s.plan->>'v3'='true' and s.plan->'target'->'facebook_positions' ? 'video_feeds'
 and s.created_at between a.created_at - interval '5 minutes' and a.created_at + interval '5 minutes'
 order by abs(extract(epoch from s.created_at-a.created_at)) limit 1) b on true
 where a.actor_id=$1 and a.status='rejected' and a.stage='adset' and a.adset_id is null
 and a.campaign_id is not null and a.plan->>'v3'='true'
 and a.plan->'target'->'facebook_positions' ? 'video_feeds'
 order by a.created_at desc limit 10`,[actor])).rows;
}
