export const cases=[
 'Facebook Feed','Facebook Feed + Reels','Facebook Feed + Stories',
 'Facebook Feed + Reels + Stories','Facebook Feed + Marketplace','Facebook Feed + Search',
 'Facebook Feed + Instagram Feed','Facebook Feed + Instagram Reels + Stories',
 'Facebook Feed + Messenger Stories','Facebook Feed + Audience Network (classic)',
 'Facebook Feed + Instagram Feed + Threads Feed','Tự động · mọi thiết bị',
 'Nhóm 1 · bỏ video_feeds','Nhóm 2 · bỏ video_feeds'
];
export function variant(source:Record<string,unknown>,n:number){
 if(!Number.isInteger(n)||n<1||n>cases.length)throw Error('Invalid test');
 const target={...source};
 if(n>=13){
  const slots=target.facebook_positions;
  if(!Array.isArray(slots)||!slots.includes('video_feeds')||slots.length<2)throw Error('Missing placement');
  target.facebook_positions=slots.filter(x=>x!=='video_feeds');
  return target;
 }
 for(const k of Object.keys(target))if(k.endsWith('_positions')||['publisher_platforms','device_platforms'].includes(k))delete target[k];
 if(n===12)return target;
 const extra:Record<number,string[]>={2:['facebook_reels'],3:['story'],4:['facebook_reels','story'],5:['marketplace'],6:['search']};
 const nets=['facebook'];
 target.device_platforms=['mobile'];
 target.publisher_platforms=nets;
 target.facebook_positions=['feed',...(extra[n]||[])];
 if([7,8,11].includes(n)){nets.push('instagram');target.instagram_positions=n===8?['reels','story']:['stream']}
 if(n===9){nets.push('messenger');target.messenger_positions=['story']}
 if(n===10){nets.push('audience_network');target.audience_network_positions=['classic']}
 if(n===11){nets.push('threads');target.threads_positions=['threads_stream']}
 return target;
}

export const extended=[
 'Feed + cột phải · máy tính','Feed + Instagram Khám phá','Feed + Messenger Inbox',
 'Feed + Audience Network video thưởng','Feed + trang cá nhân Facebook','Feed + thông báo Facebook',
 'Feed + video trong luồng','Feed + lớp phủ Reels','Feed + Instagram Feed + Explore Home',
 'Feed + Instagram Feed + tìm kiếm','Feed + Instagram Feed + trang cá nhân',
 'Feed + Instagram Feed + Reels trang cá nhân','Feed + Instagram Stories','Feed + Instagram Reels'
];
export function extraVariant(source:Record<string,unknown>,n:number){
 const target=variant(source,1);
 const fb:Record<number,string>={1:'right_hand_column',5:'profile_feed',6:'notification',7:'instream_video',8:'facebook_reels_overlay'};
 const ig:Record<number,string>={2:'explore',9:'explore_home',10:'ig_search',11:'profile_feed',12:'profile_reels',13:'story',14:'reels'};
 if(n===1)target.device_platforms=['desktop'];
 if(fb[n])target.facebook_positions=['feed',fb[n]];
 else if(ig[n]){
  target.publisher_platforms=['facebook','instagram'];
  target.instagram_positions=n>=9&&n<=12?['stream',ig[n]]:[ig[n]];
 }else if(n===3){target.publisher_platforms=['facebook','messenger'];target.messenger_positions=['messenger_home']}
 else if(n===4){target.publisher_platforms=['facebook','audience_network'];target.audience_network_positions=['rewarded_video']}
 else throw Error('Invalid case');
 return target;
}
