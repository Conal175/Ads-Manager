// Only return the verified app identifier and names of relevant granted permissions.
export async function launcherAccess(token:string,version:string){
 if(!/^v\d{2}\.0$/.test(version))return [];
 const read=async(path:string)=>{
  try{
   const res=await fetch('https://graph.facebook.com/'+version+'/'+path,{headers:{Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(res.ok)return await res.json();
  }catch{}
 };
 const [app,permissions]=await Promise.all([read('app?fields=id'),read('me/permissions?limit=100')]);
 const granted=['ads_management','ads_read','business_management','pages_manage_ads','pages_manage_posts','pages_manage_engagement','pages_read_engagement','pages_show_list'].filter(k=>
  Array.isArray(permissions?.data)&&permissions.data.some((p:{permission:string;status:string})=>p.permission===k&&p.status==='granted'));
 return ['App ID · '+(typeof app?.id==='string'&&/^\d{1,30}$/.test(app.id)?app.id:'Chưa xác minh'),'Quyền đã xác minh · '+(granted.join(', ')||'Chưa có thông tin')];
}