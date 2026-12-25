import {pagePostDriveRoot} from '@/services/page-drive-inventory';
import {authClient} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool,db} from '@/db';
import {systemSettings} from '@/db/schema';
import {resolveEffectiveSecrets} from '@/lib/api-utils';
import {validateReviewedDriveVideo} from '@/lib/page-drive-video-reviews';
import {createPageDriveVideoService} from '@/services/page-drive-video';
export const dynamic='force-dynamic';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function GET(req:Request){
 try{
  const client=await authClient();const identity=await resolveIdentity(client);if(!identity.authenticated||identity.role!=='admin')return fail(403);
  const {data:{user},error}=await client.auth.getUser();if(error||!user)return fail(401);
  const id=new URL(req.url).searchParams.get('id');if(!id||!uuid.test(id))return fail(400);
  const result=await pool.query("select drive_video from public.fanpage_publish_requests where id=$1 and actor_id=$2 and status='review' and expires_at>now()",[id,user.id]);
  const review=result.rows[0]?.drive_video;if(!validateReviewedDriveVideo(review))return fail(404);
  const range=req.headers.get('range');const parsed=range?/^bytes=(\d+)-(\d*)$/.exec(range):null;
  if(range&&!parsed)return fail(416);
  const start=parsed?Number(parsed[1]):0;const requested=parsed?.[2]?Number(parsed[2]):review.video.size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(requested)||start<0||start>=review.video.size||requested<start)return fail(416);
  const end=Math.min(requested,review.video.size-1,start+1_999_999);
  const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings);
  if(!secrets.googleServiceAccountJson||!pagePostDriveRoot(secrets.googleDriveRootFolderId))return fail(503);
  const service=await createPageDriveVideoService(secrets.googleServiceAccountJson,pagePostDriveRoot(secrets.googleDriveRootFolderId));const source=await service.open(review);
  const bytes=await source.readRange(start,end+1);const after=await source.metadata();
  if(after.version!==review.video.version||after.size!==review.video.size||after.name!==review.video.name)return fail(409);
  return new Response(new Uint8Array(bytes),{status:206,headers:{'Content-Type':'video/mp4','Content-Range':`bytes ${start}-${end}/${review.video.size}`,'Content-Length':String(bytes.length),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});
 }catch{return fail(503);}
}
