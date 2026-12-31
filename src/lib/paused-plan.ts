import {websiteTags,trackingMode} from './launcher-utm';
import {restoreLauncherSettings} from './launcher-settings';
import {postAdStep,validatePostAdPlan,type PostAdPlan,type AdCreateStep} from './meta-post-ad-plan';
import {validId} from './meta-ad-management';
export const events:Record<string,string>={Purchase:'PURCHASE',AddToCart:'ADD_TO_CART',InitiateCheckout:'INITIATED_CHECKOUT',ViewContent:'CONTENT_VIEW',Lead:'LEAD',CompleteRegistration:'COMPLETE_REGISTRATION'};
export function salesErrors(s:ReturnType<typeof restoreLauncherSettings>){
 const issues:{field:keyof typeof s;message:string}[]=[];
 try{const url=new URL(s.destinationUrl);if(url.protocol!=='https:'||url.username||url.password)throw Error()}catch{issues.push({field:'destinationUrl',message:'Nhập URL website HTTPS hợp lệ.'})}
 if(!validId(s.pixelOrDatasetId))issues.push({field:'pixelOrDatasetId',message:'Chọn Pixel của tài khoản quảng cáo.'});
 if(!Object.hasOwn(events,s.conversionEvent))issues.push({field:'conversionEvent',message:'Chọn sự kiện chuyển đổi.'});
 if(trackingMode(s)==='manual'&&s.trackingUrl&&!/^[^?&#=\s]+=[^&#\s]*(?:&[^?&#=\s]+=[^&#\s]*)*$/.test(s.trackingUrl))issues.push({field:'trackingUrl',message:'Nhập UTM dạng utm_source=facebook&utm_medium=paid.'});
 return issues;
}
export class PlanError extends Error {}
export function requirePlan(ok:unknown,message:string):asserts ok{if(!ok)throw new PlanError(message)}
export type Plan=PostAdPlan & {flowId?:string;mode:'sales'|'messages';cbo:boolean;target:Record<string,unknown>;story:Record<string,unknown>|null;tags:string;pixel:string;event:string;link:string};
export function makePlan(b:Record<string,unknown>,accountId:string,cap:number,target:Record<string,unknown>|null,thumbnail:string,greeting:string){
 const s=restoreLauncherSettings(b.advancedSettings),sales=b.objective==='OUTCOME_SALES'&&s.destinationType==='website';
 const post=b.flowType==='flow2_post_id',pageId=String(b.pageMetaId||''),video=s.metaVideoId;
 requirePlan(sales||(b.objective==='OUTCOME_ENGAGEMENT'&&s.destinationType==='messaging'&&['','messenger'].includes(s.messagingChannel.toLowerCase())),'Chọn mẫu Doanh số Website hoặc Tương tác Messenger.');
 requirePlan(s.campaignMode==='new'&&(!s.buyingType||s.buyingType==='AUCTION')&&!s.specialCategories,'Chỉ tạo chiến dịch đấu giá mới ngoài danh mục đặc biệt.');
 const cbo=s.budgetLevel==='campaign';
 requirePlan((cbo?s.budgetType==='daily':s.budgetLevel==='adset'&&s.groupPeriod!=='lifetime')&&!s.startTime&&!s.endTime,'Chọn ngân sách ngày và bỏ lịch hẹn. Có thể đặt lịch sau trên Meta.');
 const dailyBudgetMinor=Number(cbo?s.budgetAmount:b.dailyBudget);
 requirePlan(dailyBudgetMinor>0&&dailyBudgetMinor<=cap,'Kiểm tra ngân sách ngày và giới hạn an toàn.');
 requirePlan(!s.spendingLimit&&!s.devices&&!s.attribution&&!s.deliverySchedule&&!s.bidAmount&&!s.bidStrategy&&!s.interests&&!s.languages&&!s.includedAudiences&&!s.excludedAudiences&&!s.excludedLocations&&!s.instagramId&&!s.placements&&s.placementMode!=='manual','Bỏ cấu hình nâng cao chưa hỗ trợ hoặc dùng mẫu nhanh với vị trí tự động.');
 if(sales)requirePlan(!salesErrors(s).length,salesErrors(s)[0]?.message||'Kiểm tra Website.');
 const country=({'Mông Cổ':'MN','Việt Nam':'VN'} as Record<string,string>)[s.locations]||s.locations.toUpperCase();
 if(!target){
  requirePlan(/^[A-Z]{2}$/.test(country),'Nhập Mông Cổ, Việt Nam hoặc mã quốc gia 2 chữ.');
  const min=Number(s.ageMin||18),max=Number(s.ageMax||65);
  requirePlan(Number.isInteger(min)&&Number.isInteger(max)&&min>=18&&min<=max&&max<=65&&s.genders!=='other','Kiểm tra tuổi 18–65 và giới tính.');
  target={geo_locations:{countries:[country]},age_min:min,age_max:max,...(['men','women'].includes(s.genders)?{genders:[s.genders==='men'?1:2]}:{})};
 }
 requirePlan(target.geo_locations,'Đối tượng thiếu vị trí địa lý.');
 requirePlan(validId(pageId),'Chọn Fanpage.');
 const postId=post?String(b.effectiveObjectStoryId).replace(new RegExp('^'+pageId+'_'),''):video;
 if(post)requirePlan(b.effectiveObjectStoryId===pageId+'_'+postId&&validId(postId)&&!greeting,'Dùng ID Trang_ID bài viết đúng Fanpage. Bài cũ giữ nội dung và nút gốc.');
 else requirePlan(validId(video)&&thumbnail&&typeof b.primaryText==='string'&&b.primaryText.trim(),'Chọn video Meta có ảnh bìa và nhập nội dung.');
 const link=sales?s.destinationUrl:'https://m.me/'+pageId;
 requirePlan(post||(sales?['SHOP_NOW','LEARN_MORE','ORDER_NOW','SIGN_UP'].includes(String(b.ctaType)):b.ctaType==='SEND_MESSAGE'),'Chọn nút phù hợp với đích quảng cáo.');
 const story=post?null:{page_id:pageId,video_data:{video_id:video,image_url:thumbnail,message:String(b.primaryText),title:String(b.headline||''),link_description:s.description||undefined,call_to_action:{type:sales?b.ctaType:'MESSAGE_PAGE',value:{link,...(!sales?{app_destination:'MESSENGER'}:{})}},page_welcome_message:!sales&&greeting?greeting:undefined}};
 const p:Plan={accountId,pageId,postId,country:target.geo_locations&&/^[A-Z]{2}$/.test(country)?country:'MN',dailyBudgetMinor,campaignName:String(b.generatedCampaignName||''),adsetName:String(b.generatedAdsetName||''),adName:String(b.generatedAdName||''),mode:sales?'sales':'messages',cbo,target,story,link,tags:sales?websiteTags(s,b.productCode,b.mediaCode||(post?b.effectiveObjectStoryId:video)):'',pixel:sales?s.pixelOrDatasetId:'',event:sales?events[s.conversionEvent]:''};
 const problem=validatePostAdPlan(p);requirePlan(!problem,problem||'Kiểm tra cấu hình.');return p;
}
export function pausedStep(p:Plan,stage:AdCreateStep['stage'],ids:Parameters<typeof postAdStep>[2]){
 const step=postAdStep(p,stage,ids),sales=p.mode==='sales',params=step.params;
 if(stage==='campaign'){
  params.objective=sales?'OUTCOME_SALES':'OUTCOME_ENGAGEMENT';
  if(p.cbo){params.daily_budget=String(p.dailyBudgetMinor);params.bid_strategy='LOWEST_COST_WITHOUT_CAP'}
  else params.is_adset_budget_sharing_enabled='false';
 }
 if(stage==='adset'){
  if(p.cbo)delete params.daily_budget;else params.bid_strategy='LOWEST_COST_WITHOUT_CAP';
  params.destination_type=sales?'WEBSITE':'MESSENGER';
  params.optimization_goal=sales?'OFFSITE_CONVERSIONS':'CONVERSATIONS';
  params.promoted_object=JSON.stringify(sales?{pixel_id:p.pixel,custom_event_type:p.event}:{page_id:p.pageId});
  params.targeting=JSON.stringify(p.target);
 }
 if(stage==='creative'){
  if(p.story){delete params.object_story_id;params.object_story_spec=JSON.stringify(p.story)}
  if(p.flowId){
   requirePlan(p.mode==='messages'&&!!p.story&&validId(p.flowId),'Luồng chào không hợp lệ.');
   params.asset_feed_spec=JSON.stringify({additional_data:{partner_app_welcome_message_flow_id:p.flowId}});
  }
  if(p.tags)params.url_tags=p.tags;
 }
 return step;
}
