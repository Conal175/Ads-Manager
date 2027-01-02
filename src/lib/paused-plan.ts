import {imageProblem,isImage,ctas,setupProblem,strategy,targetWithPlacement} from './launcher-options';
import {websiteTags,trackingMode} from './launcher-utm';
import {restoreLauncherSettings} from './launcher-settings';
import {postAdStep,validatePostAdPlan,type PostAdPlan,type AdCreateStep} from './meta-post-ad-plan';
import {validId} from './meta-ad-management';
export const events:Record<string,string>={Purchase:'PURCHASE',AddToCart:'ADD_TO_CART',InitiateCheckout:'INITIATED_CHECKOUT',ViewContent:'CONTENT_VIEW',Lead:'LEAD',CompleteRegistration:'COMPLETE_REGISTRATION'};
export function salesErrors(s:ReturnType<typeof restoreLauncherSettings>,pixel=true){
 const issues:{field:keyof typeof s;message:string}[]=[];
 try{const url=new URL(s.destinationUrl);if(url.protocol!=='https:'||url.username||url.password)throw Error()}catch{issues.push({field:'destinationUrl',message:'Nhập URL website HTTPS hợp lệ.'})}
 if(pixel&&!validId(s.pixelOrDatasetId))issues.push({field:'pixelOrDatasetId',message:'Chọn Pixel của tài khoản quảng cáo.'});
 if(pixel&&!Object.hasOwn(events,s.conversionEvent))issues.push({field:'conversionEvent',message:'Chọn sự kiện chuyển đổi.'});
 if(trackingMode(s)==='manual'&&s.trackingUrl&&!/^[^?&#=\s]+=[^&#\s]*(?:&[^?&#=\s]+=[^&#\s]*)*$/.test(s.trackingUrl))issues.push({field:'trackingUrl',message:'Nhập UTM dạng utm_source=facebook&utm_medium=paid.'});
 return issues;
}
export class PlanError extends Error {}
export function requirePlan(ok:unknown,message:string):asserts ok{if(!ok)throw new PlanError(message)}
export type Plan=PostAdPlan & {recovery?:{newGroup?:boolean;id:string;campaign:string;adset:string};flowId?:string;imageFormat?:string;disableEnhancements?:boolean;mode:'sales'|'messages'|'app'|'form'|'social';objective?:string;goal?:string;label?:string;destination?:string;promoted?:Record<string,string>;frequency?:number[];clickDays?:number;cbo:boolean;target:Record<string,unknown>;story:Record<string,unknown>|null;tags:string;pixel:string;event:string;link:string};
export function makePlan(b:Record<string,unknown>,accountId:string,cap:number,target:Record<string,unknown>|null,thumbnail:string,greeting:string){
 const s=restoreLauncherSettings(b.advancedSettings),objective=String(b.objective);
 const post=b.flowType==='flow2_post_id',pageId=String(b.pageMetaId||''),video=s.metaVideoId;
 const route=strategy(objective,s),problemSetup=setupProblem(objective,s);
 requirePlan(route&&!problemSetup,problemSetup||'Chọn mục tiêu.');
 const sales=route.mode==='sales',chat=route.mode==='messages',app=route.mode==='app',form=route.mode==='form',social=route.mode==='social';
 const needsPixel=sales&&route.goal==='OFFSITE_CONVERSIONS';
 requirePlan(!post||!(app||form),'Mẫu tức thì và ứng dụng cần bài mới.');
 requirePlan(!greeting||chat,'Chỉ dùng lời chào cho Messenger.');
 requirePlan(s.campaignMode==='new'&&(!s.buyingType||s.buyingType==='AUCTION')&&!s.specialCategories,'Chỉ tạo chiến dịch đấu giá mới ngoài danh mục đặc biệt.');
 const cbo=s.budgetLevel==='campaign';
 requirePlan((cbo?s.budgetType==='daily':s.budgetLevel==='adset'&&s.groupPeriod!=='lifetime')&&!s.startTime&&!s.endTime,'Chọn ngân sách ngày và bỏ lịch hẹn. Có thể đặt lịch sau trên Meta.');
 const dailyBudgetMinor=Number(cbo?s.budgetAmount:b.dailyBudget);
 requirePlan(dailyBudgetMinor>0&&dailyBudgetMinor<=cap,'Kiểm tra ngân sách ngày và giới hạn an toàn.');
 requirePlan(!s.spendingLimit&&!s.deliverySchedule&&!s.bidAmount&&!s.bidStrategy&&!s.interests&&!s.languages&&!s.includedAudiences&&!s.excludedAudiences&&!s.excludedLocations&&!s.instagramId,'Bỏ cấu hình nâng cao chưa hỗ trợ hoặc dùng mẫu nhanh với vị trí tự động.');
 if(sales)requirePlan(!salesErrors(s,needsPixel).length,salesErrors(s,needsPixel)[0]?.message||'Kiểm tra Website.');
 const country=({'Mông Cổ':'MN','Việt Nam':'VN'} as Record<string,string>)[s.locations]||s.locations.toUpperCase();
 if(!target){
  requirePlan(/^[A-Z]{2}$/.test(country),'Nhập Mông Cổ, Việt Nam hoặc mã quốc gia 2 chữ.');
  const min=Number(s.ageMin||18),max=Number(s.ageMax||65);
  requirePlan(Number.isInteger(min)&&Number.isInteger(max)&&min>=18&&min<=max&&max<=65&&s.genders!=='other','Kiểm tra tuổi 18–65 và giới tính.');
  target={geo_locations:{countries:[country]},age_min:min,age_max:max,...(['men','women'].includes(s.genders)?{genders:[s.genders==='men'?1:2]}:{})};
 }
 requirePlan(target.geo_locations,'Đối tượng thiếu vị trí địa lý.');
 target=targetWithPlacement(target,s);
 requirePlan(!Array.isArray(target.facebook_positions)||!target.facebook_positions.includes('video_feeds'),'Đối tượng có Bảng tin video đã ngừng hoạt động. Chọn thủ công hoặc tự động.');
 requirePlan(!Array.isArray(target.instagram_positions)||!target.instagram_positions.includes('explore'),'Khám phá Instagram đã ngừng hỗ trợ. Chọn lại vị trí.');
 requirePlan(!Array.isArray(target.threads_positions)||!target.threads_positions.includes('stream'),'Vị trí Threads cũ. Chọn lại vị trí thủ công.');
 requirePlan(validId(pageId),'Chọn Fanpage.');
 const image=!post&&isImage(s);
 if(image)requirePlan(!imageProblem(s,accountId),imageProblem(s,accountId));
 const postId=image?pageId:post?String(b.effectiveObjectStoryId).replace(new RegExp('^'+pageId+'_'),''):video;
 if(post)requirePlan(b.effectiveObjectStoryId===pageId+'_'+postId&&validId(postId)&&!greeting,'Dùng ID Trang_ID bài viết đúng Fanpage. Bài cũ giữ nội dung và nút gốc.');
 else requirePlan((image||validId(video)&&thumbnail)&&typeof b.primaryText==='string'&&b.primaryText.trim(),'Chọn video Meta có ảnh bìa và nhập nội dung.');
 const link=sales?s.destinationUrl:chat?'https://m.me/'+pageId:app?s.storeUrl:'';
 requirePlan(post||ctas(s.destinationType,objective).includes(String(b.ctaType)),'Chọn nút phù hợp với đích quảng cáo.');
 const value=form?{lead_gen_form_id:s.formId}:app?{link,...(s.deepLink?{app_link:s.deepLink}:{})}:{link,...(chat?{app_destination:'MESSENGER'}:{})};
 const action=social?undefined:{type:chat?'MESSAGE_PAGE':b.ctaType,value};
 const card={link,name:String(b.headline||''),description:s.description||undefined,call_to_action:action};
 const hashes=s.imageHashes.split(',');
 const imageStory=social?{page_id:pageId,photo_data:{image_hash:hashes[0],caption:b.primaryText}}:
  {page_id:pageId,link_data:{message:b.primaryText,page_welcome_message:chat&&greeting?greeting:undefined,
    ...(s.creativeFormat==='carousel'?{link,child_attachments:hashes.map(image_hash=>({...card,image_hash})),multi_share_optimized:false}:{...card,image_hash:hashes[0]})}};
 const story=post?null:image?imageStory:{page_id:pageId,video_data:{video_id:video,image_url:thumbnail,message:String(b.primaryText),title:String(b.headline||''),link_description:s.description||undefined,
  call_to_action:social?undefined:{type:chat?'MESSAGE_PAGE':b.ctaType,value},page_welcome_message:chat&&greeting?greeting:undefined}};
 let promoted:Record<string,string>|undefined;
 if(needsPixel)promoted={pixel_id:s.pixelOrDatasetId,custom_event_type:events[s.conversionEvent]};
 if(form||chat)promoted={page_id:pageId,...(chat&&route.goal==='OFFSITE_CONVERSIONS'?{custom_event_type:'PURCHASE'}:{})};
 if(app)promoted={application_id:s.appId,object_store_url:s.storeUrl};
 const p:Plan={accountId,pageId,postId,country:target.geo_locations&&/^[A-Z]{2}$/.test(country)?country:'MN',dailyBudgetMinor,campaignName:String(b.generatedCampaignName||''),adsetName:String(b.generatedAdsetName||''),adName:String(b.generatedAdName||''),disableEnhancements:!post&&s.enhancements==='off',imageFormat:image?s.creativeFormat:undefined,mode:route.mode,objective,goal:route.goal,label:route.label,destination:route.destination,promoted,frequency:s.frequencyDays?[+s.frequencyDays,+s.frequencyCount]:undefined,clickDays:s.attribution?+s.attribution:undefined,cbo,target,story,link,tags:sales?websiteTags(s,b.productCode,b.mediaCode||(post?b.effectiveObjectStoryId:video)):'',pixel:needsPixel?s.pixelOrDatasetId:'',event:needsPixel?events[s.conversionEvent]:''};
 const problem=validatePostAdPlan(p);requirePlan(!problem,problem||'Kiểm tra cấu hình.');return p;
}
export function pausedStep(p:Plan,stage:AdCreateStep['stage'],ids:Parameters<typeof postAdStep>[2]){
 const step=postAdStep(p,stage,ids),sales=p.mode==='sales',params=step.params;
 if(stage==='campaign'){
  params.objective=p.objective||(sales?'OUTCOME_SALES':'OUTCOME_ENGAGEMENT');
  if(p.cbo){params.daily_budget=String(p.dailyBudgetMinor);params.bid_strategy='LOWEST_COST_WITHOUT_CAP'}
  else params.is_adset_budget_sharing_enabled='false';
 }
 if(stage==='adset'){
  if(p.cbo)delete params.daily_budget;else params.bid_strategy='LOWEST_COST_WITHOUT_CAP';
  params.destination_type=p.destination||(sales?'WEBSITE':'MESSENGER');
  params.optimization_goal=p.goal||(sales?'OFFSITE_CONVERSIONS':'CONVERSATIONS');
  if(p.promoted)params.promoted_object=JSON.stringify(p.promoted);
  else if(!p.objective)params.promoted_object=JSON.stringify(sales?{pixel_id:p.pixel,custom_event_type:p.event}:{page_id:p.pageId});
  if(p.frequency)params.frequency_control_specs=JSON.stringify([{event:'IMPRESSIONS',interval_days:p.frequency[0],max_frequency:p.frequency[1]}]);
  if(p.clickDays)params.attribution_spec=JSON.stringify([{event_type:'CLICK_THROUGH',window_days:p.clickDays}]);
  params.targeting=JSON.stringify(p.target);
 }
 if(stage==='creative'){
  if(p.story){delete params.object_story_id;params.object_story_spec=JSON.stringify(p.story)}
  if(p.flowId){
   requirePlan(p.mode==='messages'&&!!p.story&&validId(p.flowId),'Luồng chào không hợp lệ.');
   params.asset_feed_spec=JSON.stringify({additional_data:{partner_app_welcome_message_flow_id:p.flowId}});
  }
  if(p.story&&p.disableEnhancements){
   // Meta rejects the retired aggregate even for OPT_OUT (3858504).
   const features=['text_optimizations','inline_comment','generate_cta','site_extensions',
    ...(p.story.video_data?['video_highlights','video_to_image']:['image_touchups','image_templates','image_animation'])];
   params.degrees_of_freedom_spec=JSON.stringify({
    creative_features_spec:Object.fromEntries(features.map(key=>[key,{enroll_status:'OPT_OUT'}]))
   });
  }
  if(p.tags)params.url_tags=p.tags;
 }
 return step;
}
