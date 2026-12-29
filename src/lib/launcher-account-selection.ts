/** Restore only the account scope that was active in an old draft. Inactive source
 * values were previously a separate selection and must not override that scope. */
export function restoreSelectedAccountIds(payload:unknown):string[] {
 const p=payload && typeof payload==='object' && !Array.isArray(payload)?payload as Record<string,unknown>:{};
 const ids=Array.isArray(p.adAccountIds)?p.adAccountIds.filter((v):v is string=>typeof v==='string' && !!v.trim()):[];
 const fallback=typeof p.adAccountMetaId==='string' && p.adAccountMetaId.trim()? [p.adAccountMetaId]:[];
 return uniqueAccounts(ids.length?ids:fallback);
}
export function uniqueAccounts(ids:string[]):string[] {
 const seen=new Set<string>();
 return ids.filter(id=>{const key=id.replace(/^act_/,'');if(!key || seen.has(key))return false;seen.add(key);return true;});
}
export function videoReadyForAccounts(cache:{adAccountMetaId:string;metaVideoId:string|null;encodingStatus:string|null}[], ids:string[]):boolean {
 return ids.length>0 && ids.every(id=>cache.some(m=>m.adAccountMetaId.replace(/^act_/,'')===id.replace(/^act_/,'') && !!m.metaVideoId?.trim() && m.encodingStatus==='ready'));
}
