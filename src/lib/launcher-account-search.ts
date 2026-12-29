/** Filter only stored metadata; it is not a current Meta permission check. */
export function filterLauncherAccounts<T extends {name:string;metaId:string;currency?:string|null;accountStatus?:number|null}>(
 accounts:T[], search:string, filters:{currency?:string;status?:string}={}
):T[]{
 const query=search.trim().toLocaleLowerCase('vi-VN');
 return accounts.filter(a=>{
  if(!`${a.name} ${a.metaId}`.toLocaleLowerCase('vi-VN').includes(query)) return false;
  if(filters.currency==='vnd' && a.currency!=='VND') return false;
  if(filters.currency==='other' && (!a.currency || a.currency==='VND')) return false;
  if(filters.currency==='unknown' && a.currency) return false;
  if(filters.status==='active' && a.accountStatus!==1) return false;
  if(filters.status==='other' && (a.accountStatus==null || a.accountStatus===1)) return false;
  if(filters.status==='unknown' && a.accountStatus!=null) return false;
  return true;
 });
}
