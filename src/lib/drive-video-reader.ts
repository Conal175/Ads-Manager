import {MAX_DRIVE_VIDEO_BYTES,type VideoSnapshot} from './page-video-upload';
/** Range reader over a fixed Drive file id. Caller must first verify membership in the selected authorized subtree. */
type Requester=(options:{url:string;headers?:Record<string,string>;responseType?:'arraybuffer';timeout:number;maxContentLength?:number})=>Promise<{data:unknown;status:number;headers?:unknown}>;
export function createDriveVideoReader(fileId:string,request:Requester){
 if(!/^[A-Za-z0-9_-]{1,256}$/.test(fileId))throw Error('Invalid Drive ID');
 const base=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
 let knownSize:number|undefined;
 return {
  async metadata():Promise<VideoSnapshot>{
   const result=await request({url:`${base}?supportsAllDrives=true&fields=id,name,mimeType,size,version,trashed`,timeout:10000});
   const data=result.data as Record<string,unknown>;
   if(result.status!==200||!data||data.id!==fileId||data.trashed!==false||typeof data.name!=='string'||!data.name||data.mimeType!=='video/mp4'||typeof data.size!=='string'||!/^\d{1,9}$/.test(data.size)||typeof data.version!=='string'||!/^\d{1,30}$/.test(data.version))throw Error('Invalid Drive metadata');
   const size=Number(data.size);if(!Number.isSafeInteger(size)||size<=0||size>MAX_DRIVE_VIDEO_BYTES)throw Error('Invalid Drive video size');
   knownSize=size;return {id:fileId,name:data.name,mimeType:'video/mp4',size,version:data.version};
  },
  async readRange(start:number,endExclusive:number):Promise<Uint8Array>{
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(endExclusive)||start<0||endExclusive<=start||endExclusive>MAX_DRIVE_VIDEO_BYTES||knownSize===undefined||endExclusive>knownSize)throw Error('Invalid Drive range');
   const result=await request({url:`${base}?alt=media&supportsAllDrives=true`,headers:{Range:`bytes=${start}-${endExclusive-1}`},responseType:'arraybuffer',timeout:120000,maxContentLength:endExclusive-start});
   const headers=result.headers as {get?:(name:string)=>string|null;[key:string]:unknown}|undefined;
   const header=headers?.get?.('content-range')??headers?.['content-range'];
   const expected=`bytes ${start}-${endExclusive-1}/${knownSize}`;
   if(result.status!==206||typeof header!=='string'||header!==expected||!(result.data instanceof ArrayBuffer))throw Error('Invalid Drive range response');
   const bytes=new Uint8Array(result.data);if(bytes.length!==endExclusive-start)throw Error('Truncated Drive range');return bytes;
  },
 };
}
