export const MAX_PAGE_POST_CHARS=20_000;
/** Browser selection offsets are UTF-16; the limit is counted in Unicode code points. */
export function insertPostText(text:string,start:number,end:number,insert:string){
 const a=Math.max(0,Math.min(text.length,Number.isInteger(start)?start:text.length));
 const b=Math.max(a,Math.min(text.length,Number.isInteger(end)?end:a));
 const next=text.slice(0,a)+insert+text.slice(b);
 if(Array.from(next).length>MAX_PAGE_POST_CHARS)return null;
 return {text:next,caret:a+insert.length};
}
