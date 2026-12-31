import {sameOrigin} from '@/lib/auth/server';
import {testActor,pairs} from '@/lib/placement-test-source';
import {pool} from '@/db';
import {graphAds,validId} from '@/lib/meta-ad-management';
import {pausedStep} from '@/lib/paused-plan';
import {variant,extraVariant} from '@/lib/placement-cases';
import {validateAdset} from '@/lib/validate-adset';
export const maxDuration=60;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 try{
  if(!await sameOrigin())return reply({error:'Sai nguồn'},403);
  const actor=await testActor();
  if(!actor)return reply({error:'Cần quyền quản trị'},403);
  const {first,second,n,run,suite}=await req.json();
  const extra=suite==="extra";
  if(!Number.isInteger(n)||n<1||n>14||typeof run!=='string'||!/^[0-9a-f-]{36}$/.test(run))return reply({error:'Sai mã kiểm tra'},400);
  const pair=(await pairs(actor)).find(x=>x.first_id===first&&x.second_id===second);
  if(!pair)return reply({error:'Không có cặp nhóm phù hợp'},404);
  const {campaign_id:campaign,account_id:account}=pair;
  const token=process.env.META_SYSTEM_USER_TOKEN?.trim()||process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
  const plan=!extra&&n===14?pair.second_plan:pair.first_plan;
  if(!token||!/^v\d{2}\.0$/.test(version)||!validId(account)||!validId(campaign)||plan.accountId!==account)return reply({error:'Cấu hình không hợp lệ'},400);
  const parent=await graphAds(token,version,campaign,{fields:'account_id,status,objective'});
  if(parent.status!=='PAUSED'||parent.account_id!==account||parent.objective!==plan.objective)return reply({error:'Kiểm tra tài khoản, mục tiêu và trạng thái tắt của chiến dịch'},409);
  const target=(extra?extraVariant:variant)(plan.target,n);
  const step=pausedStep({...plan,target},'adset',{campaign});
  const configuration={suite:extra?'extra':'base',objective:plan.objective,goal:plan.goal,destination:plan.destination,budget:plan.dailyBudgetMinor,
   placements:Object.fromEntries(Object.entries(target).filter(([k])=>k.endsWith('_positions')||k.endsWith('_platforms')))};
  const claim=await pool.query(`insert into public.launcher_placement_tests(run_id,test_no,actor_id,request_id,campaign_id,api_version,configuration)
   values($1,$2,$3,$4,$5,$6,$7::jsonb) on conflict do nothing returning test_no`,[run,n,actor,!extra&&n===14?second:first,campaign,version,JSON.stringify(configuration)]);
  if(!claim.rows.length)return reply({error:'Đã kiểm tra trường hợp này'},409);
  const result=await validateAdset(token,version,account,campaign,step);
  await pool.query('update public.launcher_placement_tests set result=$1::jsonb where actor_id=$2 and run_id=$3 and test_no=$4',[JSON.stringify(result),actor,run,n]);
  return reply({result});
 }catch{return reply({error:'Không hoàn tất kiểm tra. Hãy đối chiếu nhật ký.'},502)}
}
