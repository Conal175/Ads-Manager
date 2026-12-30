import {redirect} from 'next/navigation';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=new URLSearchParams();
 for(const [k,v] of Object.entries(await searchParams))if(typeof v==='string')params.set(k,v);
 params.set('review','pending');
 redirect('/ad-accounts/evaluation'+(params.size?'?'+params:''));
}
