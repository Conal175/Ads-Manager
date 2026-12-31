const numeric=/^\d{1,30}$/;
export function resolveInput(raw:string,page:string){
 const input=raw.trim();
 if(!numeric.test(page))throw Error('Chọn Fanpage trước.');
 if(/^ad:\d{1,30}$/i.test(input))return {ad:input.slice(3)};
 let post=input,owner=page;
 if(!/^\d{1,30}(_\d{1,30})?$/.test(input)){
  let url:URL;
  try{url=new URL(input)}catch{throw Error('Cần link Facebook, ID số hoặc ad:ID.')}
  if(url.protocol!=='https:'||!/^((www|m|mbasic|web)\.)?facebook\.com$/.test(url.hostname)||url.port||url.username||url.password)throw Error('Chỉ nhận đường dẫn HTTPS Facebook trực tiếp.');
  const parts=url.pathname.split('/').filter(Boolean);
  if(['story.php','permalink.php'].includes(parts[0])){
   post=url.searchParams.get('story_fbid')||'';owner=url.searchParams.get('id')||page;
  }else if(parts.length===3&&parts[1]==='posts'){
   if(numeric.test(parts[0]))owner=parts[0];
   post=parts[2];
  }else if(parts.length===1&&parts[0].includes('_'))post=parts[0];
  else throw Error('Hãy dùng link bài gốc hoặc Post ID. ID video, Reel và link chia sẻ cần xác minh riêng.');
 }
 if(!/^\d{1,30}(_\d{1,30})?$/.test(post))throw Error('Cần Post ID hợp lệ.');
 if(post.includes('_'))[owner,post]=post.split('_',2);
 if(owner!==page||!numeric.test(post))throw Error('Sai Trang hoặc chưa xác định được Post ID số.');
 return {post:owner+'_'+post};
}
export function uniquePosts<T extends {id:string}>(rows:T[]){
 return [...new Map(rows.map(row=>[row.id,row])).values()];
}
