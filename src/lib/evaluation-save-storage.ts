import type {Pool,PoolClient} from 'pg';
import {savePreviewVersion,MAX_SAVE_CONFLICTS,type SaveConflict,type SaveKind} from '@/lib/evaluation-save-preview';
import type {EvaluationGroup} from '@/lib/meta-evaluation';

type Db=Pick<Pool,'query'>|Pick<PoolClient,'query'>;
type Key={campaign_id:string;media_code:string};
export type SaveSnapshot={status:string;startedAt:string;finishedAt:string;rows:unknown[];sheet:unknown[];error:string|null};
export type SaveContext={kind:SaveKind;accountId:string;since:string;until:string;userId:string;signature:string;snapshot:SaveSnapshot;groups:EvaluationGroup[]};
export class SaveConflictError extends Error {}

export function mediaSaveKeys(groups:EvaluationGroup[]):Key[]{return groups.map(g=>({campaign_id:g.campaignId,media_code:g.mediaCode}));}

export async function findSaveConflicts(db:Db,kind:SaveKind,accountId:string,since:string,until:string,keys:Key[]):Promise<SaveConflict[]>{
 const params=[accountId,since,until];
 const result=kind==='detail'
  ? await db.query<SaveConflict>(`select id::text,since_date::text as since,until_date::text as until from public.meta_evaluation_runs where account_id=$1 and since_date <= $3::date and until_date >= $2::date order by id limit 501`,params)
  : await db.query<SaveConflict>(`select p.id::text,p.since_date::text as since,p.until_date::text as until,p.campaign_id,p.media_code,p.pulled_at::text from public.meta_media_periods p join jsonb_to_recordset($4::jsonb) as n(campaign_id text,media_code text) on p.campaign_id=n.campaign_id and p.media_code=n.media_code where p.account_id=$1 and p.since_date <= $3::date and p.until_date >= $2::date order by p.id limit 501`,[...params,JSON.stringify(keys)]);
 return result.rows;
}

/** Caller owns the transaction and takes the account-scoped advisory lock before calling. */
export async function saveEvaluationInTransaction(db:Db,ctx:SaveContext,version:string){
 const {kind,accountId,since,until,userId,signature,snapshot,groups}=ctx;
 const keys=mediaSaveKeys(groups);
 const conflicts=await findSaveConflicts(db,kind,accountId,since,until,keys);
 if(conflicts.length>MAX_SAVE_CONFLICTS||savePreviewVersion(kind,signature,conflicts)!==version)throw new SaveConflictError('Dữ liệu đã thay đổi sau khi xem trước. Hãy xem trước lại; chưa lưu.');
 if(kind==='media'){
  const newer=await db.query(`select 1 from public.meta_media_periods p join jsonb_to_recordset($4::jsonb) as n(campaign_id text,media_code text) on p.campaign_id=n.campaign_id and p.media_code=n.media_code where p.account_id=$1 and p.since_date <= $3::date and p.until_date >= $2::date and p.pulled_at > $5::timestamptz limit 1`,[accountId,since,until,JSON.stringify(keys),snapshot.startedAt]);
  if(newer.rowCount)throw new SaveConflictError('Có dữ liệu giao kỳ được kéo mới hơn. Hãy kéo lại; chưa thay thế.');
  const payload=JSON.stringify(groups.map(g=>({campaign_id:g.campaignId,media_code:g.mediaCode,data:{campaignName:g.campaignName,objective:g.objective,link:g.link,currency:typeof g.ads[0]?.account_currency==='string'?g.ads[0].account_currency:null,spend:g.spend,results:g.results,reach:g.reach,ads:g.ads}})));
  await db.query(`delete from public.meta_media_periods p using jsonb_to_recordset($4::jsonb) as n(campaign_id text,media_code text) where p.account_id=$1 and p.campaign_id=n.campaign_id and p.media_code=n.media_code and p.since_date <= $3::date and p.until_date >= $2::date`,[accountId,since,until,JSON.stringify(keys)]);
  await db.query(`insert into public.meta_media_periods(account_id,campaign_id,media_code,since_date,until_date,pulled_at,actor_id,data) select $1,n.campaign_id,n.media_code,$2::date,$3::date,$5::timestamptz,$6::uuid,n.data from jsonb_to_recordset($4::jsonb) as n(campaign_id text,media_code text,data jsonb)`,[accountId,since,until,payload,snapshot.finishedAt,userId]);
 }else{
  await db.query(`delete from public.meta_evaluation_runs where account_id=$1 and since_date <= $3::date and until_date >= $2::date`,[accountId,since,until]);
  await db.query(`insert into public.meta_evaluation_runs(account_id,since_date,until_date,status,actor_id,started_at,finished_at,rows,sheet,error_message) values($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10)`,[accountId,since,until,snapshot.status,userId,snapshot.startedAt,snapshot.finishedAt,JSON.stringify(snapshot.rows),JSON.stringify(snapshot.sheet),snapshot.error]);
 }
 return {removed:conflicts.length,saved:kind==='media'?keys.length:1};
}
