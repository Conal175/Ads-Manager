/** Account metadata for launcher drafts. No token, balances or asset grants are stored here. */
export type LauncherAccountSnapshot = {id:string;name:string;currency:string;timeZone:string;accountStatus:number};
export function parseLauncherAccountSnapshot(value:unknown):LauncherAccountSnapshot|null {
 if(!value || typeof value!=='object' || Array.isArray(value)) return null;
 const v=value as Record<string,unknown>;
 const id=typeof v.account_id==='string'?v.account_id:typeof v.id==='string'?v.id.replace(/^act_/, ''):'';
 const name=typeof v.name==='string'?v.name.trim():'';
 const currency=typeof v.currency==='string'?v.currency.trim():'';
 const timeZone=typeof v.timezone_name==='string'?v.timezone_name.trim():'';
 if(!/^\d{1,30}$/.test(id)||!name||name.length>250||! /^[A-Z]{3}$/.test(currency)||!timeZone||timeZone.length>100||!Number.isSafeInteger(v.account_status)||Number(v.account_status)<0) return null;
 return {id,name,currency,timeZone,accountStatus:Number(v.account_status)};
}
