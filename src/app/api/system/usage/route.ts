import {authorizeApi} from '@/lib/auth/server';
import {pool} from '@/db';

export const dynamic='force-dynamic';
export async function GET(){
 const denied=await authorizeApi('admin');if(denied)return denied;
 try{
  const result=await pool.query(`select now() as checked,pg_database_size(current_database())::float8 as bytes,
   (select json_agg(t) from (select relname as name,pg_total_relation_size(relid)::float8 as bytes
     from pg_stat_user_tables where schemaname='public' order by bytes desc limit 5) t) as tables,
   count(*) filter(where kind='comment' and data->>'state'='queued')::int as pending,
   count(*) filter(where kind='comment' and data->>'state'='queued' and (data->>'when')::timestamptz<now()-interval '15 minutes')::int as late,
   count(*) filter(where kind='comment' and data->>'state'='sending')::int as sending,
   count(*) filter(where kind='schedule' and data->>'active'='true')::int as reports,
   coalesce(bool_or(kind='seed_control' and ref='pause' and scope='*' and data->>'paused'='true'),false) as stopped
   from public.ops_records where kind in ('comment','schedule','seed_control')`);
  const files=await pool.query(`select coalesce(sum((metadata->>'size')::bigint),0)::float8 bytes
    from storage.objects where metadata->>'size' ~ '^[0-9]+$'`).catch(()=>null);
  return Response.json({...result.rows[0],files:files?.rows[0]?.bytes??null},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return Response.json({error:'Không đọc được dung lượng.'},{status:503})}
}
