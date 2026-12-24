/** Preserve input order while indexing related records once instead of filtering per creative. */
export function indexByCreative<T extends {creativeId:number|null}>(items:readonly T[]):Map<number,T[]> {
 const index=new Map<number,T[]>();
 for(const item of items){if(item.creativeId===null)continue;const group=index.get(item.creativeId);if(group)group.push(item);else index.set(item.creativeId,[item]);}
 return index;
}
