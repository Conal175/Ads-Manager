import type {PostMutation} from './page-post-mutations';
type Queryable={query:(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};
export async function createMutationReview(db:Queryable,actor:string,id:string,action:PostMutation,oldMessage:string){
 const result=await db.query(`insert into public.fanpage_post_mutation_reviews(id,actor_id,page_id,post_id,action,old_message,new_message,expires_at)
 values($1,$2,$3,$4,$5,$6,$7,now()+interval '10 minutes') returning id::text,page_id,post_id,action,old_message,new_message,expires_at`,[id,actor,action.pageId,action.postId,action.kind,oldMessage,action.kind==='edit'?action.message:null]);return result.rows[0];
}
export async function claimMutationReview(db:Queryable,actor:string,id:string){
 const result=await db.query(`update public.fanpage_post_mutation_reviews set status='sending',updated_at=now() where id=$1 and actor_id=$2 and status='review' and expires_at>now() returning id::text,page_id,post_id,action,old_message,new_message`,[id,actor]);return result.rows[0]??null;
}
export async function finishMutationReview(db:Queryable,actor:string,id:string,status:'accepted'|'rejected'|'unknown',code?:number){
 const result=await db.query(`update public.fanpage_post_mutation_reviews set status=$3,error_code=$4,updated_at=now() where id=$1 and actor_id=$2 and status='sending' returning id::text`,[id,actor,status,code??null]);return result.rows[0]??null;
}
