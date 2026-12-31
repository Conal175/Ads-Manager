import type {LauncherSettings} from './launcher-settings';
export const networks:Record<string,[string,Record<string,string>]>={
 facebook:['Facebook',{feed:'Bảng tin',facebook_reels:'Reels',story:'Tin',marketplace:'Marketplace',search:'Tìm kiếm',profile_feed:'Trang cá nhân',notification:'Thông báo',instream_video:'Trong luồng',facebook_reels_overlay:'Lớp phủ Reels',right_hand_column:'Cột phải'}],
 instagram:['Instagram',{stream:'Bảng tin',story:'Tin',reels:'Reels',explore_home:'Trang chủ Khám phá',ig_search:'Tìm kiếm',profile_feed:'Trang cá nhân',profile_reels:'Reels trang cá nhân'}],
 messenger:['Messenger',{messenger_home:'Hộp thư',story:'Tin'}],
 audience_network:['Audience Network',{classic:'Ứng dụng và web',rewarded_video:'Video có thưởng'}],
 threads:['Threads',{threads_stream:'Bảng tin'}]
};
export function selectedSlots(s:LauncherSettings){
 return (s.placements||'').split(',').filter(Boolean).map(k=>k.includes(':')||Object.hasOwn(networks,k)?k:'facebook:'+k)
}
export function repairSlots(s:LauncherSettings){
 const list=selectedSlots(s).filter(k=>k!=='facebook:video_feeds'&&k!=='instagram:explore').map(k=>k==='threads:stream'?'threads:threads_stream':k);
 return {...s,placements:[...new Set(list)].join(',')};
}
export function stale(s:LauncherSettings){
 return selectedSlots(s).some(k=>k==='facebook:video_feeds'||k==='instagram:explore'||k==='threads:stream');
}
export function restriction(s:LauncherSettings,key:string){
 const list=selectedSlots(s);
 const has=(net:string,k:string)=>list.includes(net)||list.includes(net+':'+k);
 const feed=has('facebook','feed');
 const mobile=(s.devices||'').includes('mobile');
 if(key==='facebook:right_hand_column'&&!(s.devices||'').includes('desktop'))return 'Cần máy tính';
 if(['facebook:marketplace','facebook:search','facebook:profile_feed','facebook:notification'].includes(key)&&!feed)return 'Cần Bảng tin Facebook';
 if(['facebook:story','messenger:story'].includes(key)){
  if(!mobile)return 'Cần di động';
  if(!feed&&!has('instagram','story'))return 'Cần Bảng tin Facebook hoặc Tin Instagram';
 }
 if(['instagram:explore_home','instagram:ig_search','instagram:profile_feed','instagram:profile_reels'].includes(key)&&!has('instagram','stream'))return 'Dùng kèm Bảng tin Instagram theo cấu hình đã thử';
 if(key.startsWith('threads')&&!has('instagram','stream'))return 'Cần Bảng tin Instagram';
 if(key==='audience_network:rewarded_video'&&['image','carousel'].includes(s.creativeFormat))return 'Cần video';
 return '';
}
export function placementError(s:LauncherSettings){
 if(!['','manual','automatic','saved'].includes(s.placementMode))return 'Chọn lại chế độ vị trí.';
 if(s.placementMode!=='manual')return s.devices||s.placements?'Vị trí cũ không tương thích. Chọn lại vị trí.':'';
 if(stale(s))return 'Cập nhật vị trí cũ trước khi kiểm tra.';
 const list=selectedSlots(s);
 if(list.length===1&&list[0]==='facebook:right_hand_column'&&s.creativeFormat!=='image')return 'Thêm Bảng tin khi dùng cột phải với video hoặc quay vòng.';
 if(!list.length||!s.devices||s.devices.split(',').some(x=>!['mobile','desktop'].includes(x)))return 'Chọn thiết bị và vị trí quảng cáo.';
 for(const k of list){
  const [net,slot,...rest]=k.split(':');
  if(rest.length||!Object.hasOwn(networks,net)||k!==net&&(!Object.hasOwn(networks[net][1],slot)||list.includes(net)))return 'Chọn lại vị trí quảng cáo.';
  const problem=restriction(s,k);
  if(problem)return (slot?networks[net][1][slot]:networks[net][0])+' · '+problem;
 }
 return '';
}
export function targetWithPlacement(target:Record<string,unknown>,s:LauncherSettings){
 if(s.placementMode!=='manual'&&s.placementMode!=='automatic')return target;
 const out={...target};
 for(const key of Object.keys(out))if(key.endsWith('_positions'))delete out[key];
 if(s.placementMode==='automatic'){
  delete out.publisher_platforms;delete out.device_platforms;
  return out;
 }
 const slots=selectedSlots(s),nets=[...new Set(slots.map(x=>x.split(':')[0]))];
 for(const net of nets)if(!slots.includes(net))out[net+'_positions']=slots.filter(k=>k.startsWith(net+':')).map(k=>k.split(':')[1]);
 return {...out,publisher_platforms:nets,device_platforms:s.devices.split(',')};
}
export function placementLabel(s:LauncherSettings){
 if(s.placementMode!=='manual')return s.placementMode==='automatic'?'Tự động · mọi nền tảng':'Theo đối tượng đã lưu';
 const nets=[...new Set(selectedSlots(s).map(k=>networks[k.split(':')[0]]?.[0]))];
 return nets.join(', ')+' · '+s.devices.replace('mobile','Di động').replace('desktop','Máy tính');
}
