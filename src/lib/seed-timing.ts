export function timingError(steps:{delay:number}[], spacing:number, posts=1){
 if(!steps.length||steps.some(({delay})=>!Number.isInteger(delay)||delay<0||delay>43200))
  return 'Nhập số phút nguyên, tối đa 30 ngày.';
 if(steps.some(({delay},i)=>i>0&&delay<=steps[i-1].delay))
  return 'Mỗi bình luận sau phải cách bình luận trước ít nhất 1 phút. Kiểm tra lại mẫu cũ trước khi dùng.';
 if(!Number.isInteger(spacing)||spacing<1||spacing>43200)return 'Khoảng nghỉ giữa các bài phải từ 1 đến 43.200 phút.';
 if(offsetFor(steps,spacing,Math.max(0,posts-1),steps.length-1)>43200)return 'Tổng lịch vượt 30 ngày. Giảm số bài hoặc thời gian chờ.';
 return '';
}
export function offsetFor(steps:{delay:number}[],spacing:number,post:number,index:number){
 return post*(steps[steps.length-1].delay-steps[0].delay+spacing)+steps[index].delay;
}
export function adjustWait<T extends {delay:number}>(steps:T[],index:number,minutes:number){
 const shift=(index?steps[index-1].delay:0)+minutes-steps[index].delay;
 return steps.map((s,i)=>i<index?s:{...s,delay:s.delay+shift});
}
