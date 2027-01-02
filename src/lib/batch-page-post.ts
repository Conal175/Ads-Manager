export type BatchReview={id:string;page_id:string;message:string;scheduled_at:string|null;media_name:string|null;media_type:string|null;expires_at:string;drive_video?:boolean};
export type BatchOutcome={id:string;status:'accepted'|'rejected'|'unknown'|'not_sent';metaId?:string;detail?:string};
type Send=(id:string)=>Promise<{status?:string;id?:string;error?:string;code?:number}>;
/** Sequential dispatch: stop on any uncertain or rejected result; never retry. */
export async function submitReviewedPosts(reviews:BatchReview[],send:Send,onResult:(result:BatchOutcome)=>void,shouldContinue:()=>boolean,now:()=>number=Date.now):Promise<BatchOutcome[]>{
 const results:BatchOutcome[]=[];let stopped=false;
 for(const review of reviews){
  if(stopped||!shouldContinue()||Date.parse(review.expires_at)<=now()){
   stopped=true;const item:BatchOutcome={id:review.id,status:'not_sent'};results.push(item);onResult(item);continue;
  }
  let item:BatchOutcome;
  try{
   const response=await send(review.id);
   if(response.status==='accepted'&&typeof response.id==='string')item={id:review.id,status:'accepted',metaId:response.id};
   else if(response.status==='rejected')item={id:review.id,status:'rejected',detail:response.error|| (response.code?`Mã Meta ${response.code}`:'Meta không tiếp nhận.')};
   else item={id:review.id,status:'unknown',detail:'Không xác định được kết quả; kiểm tra Facebook trước khi thử lại.'};
  }catch{item={id:review.id,status:'unknown',detail:'Mất kết nối; kiểm tra Facebook trước khi thử lại.'};}
  results.push(item);onResult(item);if(item.status!=='accepted')stopped=true;
 }
 return results;
}
