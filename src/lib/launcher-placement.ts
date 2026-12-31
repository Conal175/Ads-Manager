import type {LauncherSettings} from './launcher-settings';
export const networks:Record<string,[string,Record<string,string>]>={
 facebook:['Facebook',{feed:'Bảng tin',facebook_reels:'Reels',story:'Tin',marketplace:'Marketplace',search:'Tìm kiếm',video_feeds:'Bảng tin video',right_hand_column:'Cột phải'}],
 instagram:['Instagram',{stream:'Bảng tin',story:'Tin',reels:'Reels',explore:'Khám phá'}],
 messenger:['Messenger',{messenger_home:'Hộp thư',story:'Tin'}],
 audience_network:['Audience Network',{classic:'Ứng dụng và web',rewarded_video:'Video có thưởng'}],
 threads:['Threads',{stream:'Bảng tin'}]
};
export function selectedSlots(s:LauncherSettings){
 return s.placements.split(',').filter(Boolean).map(k=>k.includes(':')||Object.hasOwn(networks,k)?k:'facebook:'+k)
}
export function placementError(s:LauncherSettings){
 if(s.placementMode!=='manual')return s.devices||s.placements?'Vị trí cũ không tương thích. Chọn lại vị trí.':'';
 const list=selectedSlots(s);
 if(!list.length||!s.devices||s.devices.split(',').some(x=>!['mobile','desktop'].includes(x)))return 'Chọn thiết bị và vị trí quảng cáo.';
 for(const k of list){
  const [net,slot,...rest]=k.split(':');
  if(rest.length||!Object.hasOwn(networks,net)||k!==net&&(!Object.hasOwn(networks[net][1],slot)||list.includes(net)))return 'Chọn lại vị trí quảng cáo.';
  if(slot==='right_hand_column'&&!s.devices.includes('desktop'))return 'Cột phải cần máy tính.';
 }
 return '';
}
export function targetWithPlacement(target:Record<string,unknown>,s:LauncherSettings){
 if(s.placementMode!=='manual')return target;
 const out={...target};
 for(const key of Object.keys(out))if(key.endsWith('_positions'))delete out[key];
 const slots=selectedSlots(s),nets=[...new Set(slots.map(x=>x.split(':')[0]))];
 for(const net of nets)if(!slots.includes(net))out[net+'_positions']=slots.filter(k=>k.startsWith(net+':')).map(k=>k.split(':')[1]);
 return {...out,publisher_platforms:nets,device_platforms:s.devices.split(',')};
}
export function placementLabel(s:LauncherSettings){
 if(s.placementMode!=='manual')return 'Tự động / theo đối tượng';
 const nets=[...new Set(selectedSlots(s).map(k=>networks[k.split(':')[0]]?.[0]))];
 return nets.join(', ')+' · '+s.devices.replace('mobile','Di động').replace('desktop','Máy tính');
}
