import {pagePostDriveRoot} from '@/services/page-drive-inventory';
import {GoogleAuth} from 'google-auth-library';
import {authorizeApi} from '@/lib/auth/server';
import {db} from '@/db';
import {systemSettings} from '@/db/schema';
import {resolveEffectiveSecrets} from '@/lib/api-utils';
import {previewPageDriveInventory} from '@/services/page-drive-inventory';
import {drivePreviewRange} from '@/lib/drive-media-preview';
export const dynamic='force-dynamic';
const fail=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const valid=(s:string|null):s is string=>!!s&&/^[A-Za-z0-9_-]{1,256}$/.test(s);
/** Read-only preview of a file proved to be inside the configured Drive subtree. */
export async function GET(req:Request){
 const denied=await authorizeApi('admin');if(denied)return denied;
 const params=new URL(req.url).searchParams;const productId=params.get('product'),folderId=params.get('folder'),fileId=params.get('file');
 if(!valid(productId)||!valid(folderId)||!valid(fileId))return fail(400);
 try{
  const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings);
  if(!secrets.googleServiceAccountJson||!pagePostDriveRoot(secrets.googleDriveRootFolderId))return fail(503);
  const files=(await previewPageDriveInventory(secrets.googleServiceAccountJson,pagePostDriveRoot(secrets.googleDriveRootFolderId),{productId,folderId})).files.filter(file=>file.id===fileId);
  if(files.length!==1||!files[0].sizeBytes||!/^\d{1,9}$/.test(files[0].sizeBytes))return fail(404);
  const file=files[0],size=Number(file.sizeBytes),range=drivePreviewRange(file.mimeType,size,req.headers.get('range'));if(!range)return fail(416);
  const credentials=JSON.parse(secrets.googleServiceAccountJson) as {client_email?:unknown;private_key?:unknown};
  if(typeof credentials.client_email!=='string'||typeof credentials.private_key!=='string')return fail(503);
  const auth=new GoogleAuth({credentials:{client_email:credentials.client_email,private_key:credentials.private_key},scopes:['https://www.googleapis.com/auth/drive.readonly']});const client=await auth.getClient();
  const length=range.end-range.start+1;
  const response=await client.request<ArrayBuffer>({url:`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,headers:{Range:`bytes=${range.start}-${range.end}`},responseType:'arraybuffer',timeout:30000,maxContentLength:length,redirect:'error',retry:false});
  const contentRange=response.headers.get('content-range');
  if(response.status!==206||contentRange!==`bytes ${range.start}-${range.end}/${size}`||!(response.data instanceof ArrayBuffer)||response.data.byteLength!==length)return fail(502);
  const headers:Record<string,string>={'Content-Type':file.mimeType,'Content-Length':String(length),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'};
  if(range.partial)headers['Content-Range']=`bytes ${range.start}-${range.end}/${size}`;
  return new Response(new Uint8Array(response.data),{status:range.partial?206:200,headers});
 }catch{return fail(502);}
}
