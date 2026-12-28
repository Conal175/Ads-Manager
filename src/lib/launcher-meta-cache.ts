/** Per-user, per-tab read-only snapshots. Never cache tokens or treat a snapshot as authorization. */
export const LAUNCHER_CACHE_TTL_MS = 30 * 60 * 1000;
type Snapshot<T> = {savedAt:number; data:T};
const prefix='ads-manager:launcher-meta:v1:';
export function readLauncherCache<T>(storage:Pick<Storage,'getItem'|'removeItem'>, userId:string, key:string, now=Date.now()):Snapshot<T>|null {
 try {
  const name=prefix+userId+':'+key, raw=storage.getItem(name);
  if(!raw)return null;
  const entry=JSON.parse(raw) as Snapshot<T>;
  if(!entry || !Number.isFinite(entry.savedAt) || entry.savedAt>now || now-entry.savedAt>LAUNCHER_CACHE_TTL_MS || !entry.data || typeof entry.data!=='object') {storage.removeItem(name);return null;}
  return entry;
 } catch {return null;}
}
export function writeLauncherCache<T>(storage:Pick<Storage,'setItem'>,userId:string,key:string,data:T,now=Date.now()):void {
 try {storage.setItem(prefix+userId+':'+key,JSON.stringify({savedAt:now,data}));} catch {/* storage can be disabled or full */}
}
