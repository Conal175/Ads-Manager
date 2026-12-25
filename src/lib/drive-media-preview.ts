/** Limit Drive preview responses; video players may seek using a single byte range. */
export function drivePreviewRange(mime:string,size:number,header:string|null):{start:number;end:number;partial:boolean}|null{
 if(!Number.isSafeInteger(size)||size<=0)return null;
 if(mime==='image/jpeg'||mime==='image/png'||mime==='image/webp')return size<=3_000_000&&!header?{start:0,end:size-1,partial:false}:null;
 if(mime!=='video/mp4'||size>=100_000_000)return null;
 const match=header?/^bytes=(\d+)-(\d*)$/.exec(header):null;
 if(header&&!match)return null;
 const start=match?Number(match[1]):0,requested=match?.[2]?Number(match[2]):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(requested)||start<0||start>=size||requested<start)return null;
 return {start,end:Math.min(requested,size-1,start+1_999_999),partial:true};
}
