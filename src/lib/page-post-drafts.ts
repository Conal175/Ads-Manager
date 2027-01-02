/** Storage has no Meta capability; every draft is scoped to its authenticated owner. */
type QueryResult = {rows: Record<string, unknown>[]};
type Queryable = {query: (sql:string, params:unknown[])=>Promise<QueryResult>};
export const MAX_PAGE_DRAFT_LENGTH=20000;
export function validDraftPageId(id:unknown):id is string {return typeof id==='string' && /^\d{1,30}$/.test(id);}
export function validDraftMessage(message:unknown):message is string {return typeof message==='string' && message.trim().length>0 && Array.from(message).length<=MAX_PAGE_DRAFT_LENGTH && !message.includes('\0');}
export async function savePageDraft(db:Queryable, userId:string, pageId:string, message:string) {
 const result=await db.query('insert into public.fanpage_post_drafts(actor_id,page_id,message) values($1,$2,$3) returning id::text,page_id,message,created_at',[userId,pageId,message]);
 return result.rows[0];
}
export async function listPageDrafts(db:Queryable, userId:string, pageId:string) {
 const result=await db.query('select id::text,page_id,message,created_at from public.fanpage_post_drafts where actor_id=$1 and page_id=$2 order by created_at desc,id desc limit 20',[userId,pageId]);
 return result.rows;
}
