import {pool} from '@/db';
import {validSale} from '@/lib/ops-sales';
import {validId} from '@/lib/meta-ad-management';
// Accept daily totals only. Never ingest customer details or overwrite a manual reconciliation.
export async function POST(req:Request){
 const secret=process.env.ADS_SALES_SECRET;
 if(!secret||secret.length<32||req.headers.get('authorization')!=='Bearer '+secret)return new Response(null,{status:403});
 try{
  const {account,product,date,orders,revenue,cost}=await req.json();
  const data={product,date,orders,revenue,cost,source:'crm'};
  if(!validId(account)||!validSale(data))return Response.json({error:'Invalid VND daily totals'},{status:400});
  const result=await pool.query(`insert into public.ops_records(kind,scope,ref,data) values('sale',$1,$2,$3)
    on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()
    where ops_records.data->>'source'='crm' returning ref`,[account,date+':'+product,JSON.stringify(data)]);
  if(!result.rowCount)return Response.json({error:'Manual entry exists'},{status:409});
  return Response.json({ok:true});
 }catch{return Response.json({error:'Unable to save daily sales'},{status:400})}
}
