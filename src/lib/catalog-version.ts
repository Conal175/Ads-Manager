import {pool} from '@/db';
// Shared catalogs only. Authorize every request BEFORE calling this helper.
// Row versions also detect edits that don't update synced_at, and deletions.
const groups={
 creatives:['creatives','products','meta_media_cache','meta_posts'],
 assets:['meta_assets'],
 presets:['ad_presets'],
 drafts:['ad_drafts']
} as const;
export async function catalogVersion(group:keyof typeof groups,req:Request){
 const columns=groups[group].map(t=>`(select md5(coalesce(string_agg(id::text||':'||xmin::text,',' order by id),'')) from public.${t})`);
 const row=await pool.query(`select concat_ws('-',${columns.join(',')}) as version`);
 const tag='W/"v1-'+group+'-'+row.rows[0].version+'"';
 const headers={'Cache-Control':'private, no-cache, must-revalidate',ETag:tag,Vary:'Cookie'};
 const unchanged=req.headers.get('if-none-match')===tag?new Response(null,{status:304,headers}):null;
 return {headers,unchanged};
}
