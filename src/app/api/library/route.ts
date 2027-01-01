import {authClient,authorizeApi} from '@/lib/auth/server';
import {pool} from '@/db';
import {resolveSession} from '@/lib/auth/identity';
export const dynamic='force-dynamic';
const json=Response.json;
export async function GET(req:Request){
 const identity=await resolveSession(await authClient()),admin=identity.role==='admin';
 if(!identity.authenticated||!identity.user||(!admin&&identity.role!=='operator'))return json({error:'Không đủ quyền.'},{status:403});
 if(new URL(req.url).searchParams.has('usage')){
  if(!admin)return json({admin:false,usage:[]});
  const actor=identity.user.id;
  const usage=(await pool.query(`select c.id as media,u.account_id as account,u.video_id as video,u.state,u.updated_at,
    a.ad_id as ad,a.campaign_id as campaign,a.plan->>'campaignName' as name,a.plan->>'adsetName' as grp,a.plan->>'pageId' as page,
    a.plan#>>'{story,video_data,message}' as message,m.data->>'post' as post
    from launcher_drive_uploads u join creatives c on c.drive_file_id=u.file_id
    left join meta_post_ad_requests a on a.account_id=u.account_id and a.actor_id=$1 and a.status='completed' and a.plan#>>'{story,video_data,video_id}'=u.video_id
    left join ops_records m on m.kind='verified_post' and m.scope=a.plan->>'pageId' and m.ref=a.ad_id
    where u.actor_id=$1 order by u.updated_at desc`,[actor])).rows;
  const ids=[...new Set(usage.map(u=>u.ad).filter(Boolean))];
  const days=ids.length?(await pool.query(`select distinct on (r->>'id',r->>'date',r->>'account') r->>'id' as id,r->>'account' as account,r->>'date' as date, data->>'currency' as currency,r->>'spend' as spend,r->>'clicks' as clicks,r->>'impressions' as impressions
    from ops_records cross join lateral jsonb_array_elements(case when jsonb_typeof(data->'rows')='array' then data->'rows' else '[]'::jsonb end) r
    where kind='report_day' and right(ref,10)>=to_char(current_date-31,'YYYY-MM-DD') and r->>'id'=any($1::text[]) order by r->>'id',r->>'date',r->>'account',updated_at desc`,[ids])).rows:[];
  return json({admin,usage,days});
 }
 const rows=await pool.query("select ref,data,updated_at from ops_records where kind='library_copy' and scope='shared' order by updated_at desc");
 return json({admin,items:rows.rows});
}
export async function POST(req:Request){
 const denied=await authorizeApi('operator',true);if(denied)return denied;
 const b=await req.json(),ref=crypto.randomUUID();
 const data:Record<string,string>={};
 for(const k of ['name','product','language','text','headline','description','cta','link','media']){
  if(typeof b[k]!=='string'||b[k].length>(k==='text'?20000:k==='link'?2048:500))return json({error:'Kiểm tra độ dài '+k},{status:400});
  data[k]=b[k].trim();
 }
 if(!data.name||!data.text||(data.link&&!/^https:\/\/[^\s]+$/i.test(data.link)))return json({error:'Cần tên, nội dung và đường dẫn HTTPS nếu có.'},{status:400});
 if(b.parent){
  const old=(await pool.query("select data from ops_records where kind='library_copy' and scope='shared' and ref=$1",[b.parent])).rows[0];
  if(!old)return json({error:'Không tìm thấy bản gốc.'},{status:409});
  data.parent=b.parent;
 }
 await pool.query("insert into ops_records(kind,scope,ref,data) values('library_copy','shared',$1,$2)",[ref,JSON.stringify(data)]);
 return json({ref});
}
