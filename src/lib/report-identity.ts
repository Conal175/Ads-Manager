export const labels={MESS:'Tin nhắn',PURCHASES:'Mua hàng',CONVERSION:'Đăng ký',TRAFFIC:'Tiếp cận cũ',LPV:'Xem trang đích',LEAD:'Khách tiềm năng',ENGAGE:'Tương tác',CPM:'Nhận biết · CPM',VIDEO:'Xem video 3 giây'};
export type Goal=keyof typeof labels;
export const extraGoals=['LPV','LEAD','ENGAGE','CPM','VIDEO'] as const;
export function launchGoal(objective:string,destination:string,event:string){
 if(destination==='messaging')return 'MESS';
 if(objective==='OUTCOME_TRAFFIC'||objective==='TRAFFIC')return 'LPV';
 if(destination==='website')return ({Purchase:'PURCHASES',CompleteRegistration:'CONVERSION',Lead:'LEAD'} as Record<string,string>)[event]||'';
 if(objective==='OUTCOME_AWARENESS')return 'CPM';
 return '';
}
export function generatedName(product:string,objective:string,destination:string,event:string,date:string,target:string){
 const goal=launchGoal(objective,destination,event);
 return goal?[date,goal,product,target.replaceAll('_','-')||'BROAD','ADS'].join('_'):[product,objective,date,target].join('_');
}
export function identify(name:string){
 const s=name.trim().toUpperCase();
 const old=s.match(/^([A-Z0-9.-]+)_(OUTCOME_[A-Z]+|MESSAGES|MESS|TRAFFIC|CONVERSIONS|PURCHASES|CONVERSION)_\d{8}_/);
 if(old)return {product:old[1],objective:({MESS:'MESS',MESSAGES:'MESS',PURCHASES:'PURCHASES',CONVERSION:'CONVERSION',TRAFFIC:'LPV',OUTCOME_TRAFFIC:'LPV',OUTCOME_AWARENESS:'CPM'} as Record<string,Goal>)[old[2]]};
 const parts=s.split('_');
 if(parts.length===5&&parts.every(x=>x.trim())&&Object.hasOwn(labels,parts[1]))return {product:parts[2],objective:parts[1] as Goal};
 const goal:Goal|undefined=/LƯỢT MUA/.test(s)?'PURCHASES':/NHẬN BIẾT/.test(s)?'CPM':/TIN NHẮN|DS[.]MES/.test(s)?'MESS':undefined;
 return {product:'',objective:goal};
}
export function metaGoal(row:Record<string,unknown>):Goal|undefined{
 const opt=String(row.optimization_goal||''),obj=String(row.objective||'');
 if(opt==='CONVERSATIONS'||obj==='MESSAGES')return 'MESS';
 if(opt==='LANDING_PAGE_VIEWS')return 'LPV';
 if(opt==='POST_ENGAGEMENT')return 'ENGAGE';
 if(opt==='THRUPLAY'||opt==='VIDEO_VIEWS')return 'VIDEO';
 if(opt==='LEAD_GENERATION')return 'LEAD';
 if(obj==='OUTCOME_AWARENESS'||obj==='REACH'||obj==='BRAND_AWARENESS')return 'CPM';
 if(row.custom_event_type)return ({PURCHASE:'PURCHASES',COMPLETE_REGISTRATION:'CONVERSION',LEAD:'LEAD'} as Record<string,Goal>)[String(row.custom_event_type)];
 if(obj==='OUTCOME_TRAFFIC'||obj==='LINK_CLICKS')return 'LPV';
}
