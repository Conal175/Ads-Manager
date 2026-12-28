/** Filter locally; never change the selected account(s) or call Meta. */
export function filterLauncherAccounts<T extends {name:string;metaId:string}>(accounts:T[],search:string):T[]{
 const query=search.trim().toLocaleLowerCase('vi-VN');
 return accounts.filter(a=>`${a.name} ${a.metaId}`.toLocaleLowerCase('vi-VN').includes(query));
}
