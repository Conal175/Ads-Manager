import type {LauncherSettings} from './launcher-settings';
export const destinations:Record<string,string>={
 website:'Trang web',messaging:'Messenger',on_ad:'Trên quảng cáo',instant_form:'Mẫu phản hồi tức thì',
 app:'Ứng dụng',profile:'Trang Facebook / Instagram',calls:'Cuộc gọi',combined:'Website và mẫu tức thì',
 chatForm:'Mẫu tức thì và Messenger',webCall:'Website và cuộc gọi',live:'Video trực tiếp Instagram',whatsapp:'WhatsApp',instagram:'Instagram'
};
const clicks=['Lượt nhấp liên kết','Tiếp cận','Lượt hiển thị'];
const traffic=['Lượt xem trang đích',...clicks];
const conversions=['Lượt chuyển đổi','Giá trị chuyển đổi',...traffic];
const video=['ThruPlay','Xem liên tục 2 giây'];
const chat='Cuộc trò chuyện',purchase='Lượt mua qua tin nhắn',value='Giá trị mua qua tin nhắn';
const other={calls:['Cuộc gọi'],live:['Lượt xem trực tiếp']};
export const matrix:Record<string,Record<string,string[]>>={
 OUTCOME_AWARENESS:{on_ad:['Tiếp cận','Lượt hiển thị','Ghi nhớ quảng cáo',...video]},
 OUTCOME_TRAFFIC:{website:traffic,profile:['Lượt truy cập Trang'],messaging:[clicks[0]],app:[clicks[0]],...other},
 OUTCOME_ENGAGEMENT:{messaging:[chat,'Khách hàng tiềm năng qua tin nhắn',purchase,value,clicks[0]],on_ad:['Tương tác bài viết',...video,'Phản hồi sự kiện'],website:['Lượt chuyển đổi'],profile:['Lượt thích Trang'],app:['Sự kiện ứng dụng'],...other},
 OUTCOME_LEADS:{instant_form:['Khách hàng tiềm năng'],website:['Lượt chuyển đổi'],combined:['Lượt chuyển đổi'],chatForm:['Khách hàng tiềm năng'],messaging:['Khách hàng tiềm năng qua tin nhắn'],webCall:['Lượt chuyển đổi'],instagram:[chat],whatsapp:[chat],app:['Sự kiện ứng dụng'],...other},
 OUTCOME_APP_PROMOTION:{app:['Cài đặt ứng dụng','Sự kiện ứng dụng']},
 OUTCOME_SALES:{website:conversions,messaging:[chat,purchase,value,'Lượt chuyển đổi',...clicks],app:['Sự kiện ứng dụng'],webCall:['Lượt chuyển đổi'],...other}
};
export const buttons:Record<string,string>={SHOP_NOW:'Mua ngay',ORDER_NOW:'Đặt hàng ngay',BOOK_TRAVEL:'Đặt ngay',DOWNLOAD:'Tải xuống',GET_SHOWTIMES:'Xem suất chiếu',LEARN_MORE:'Tìm hiểu thêm',LISTEN_NOW:'Nghe ngay',OPEN_LINK:'Mở liên kết',SIGN_UP:'Đăng ký',SUBSCRIBE:'Đăng ký dài hạn',SEND_MESSAGE:'Gửi tin nhắn',INSTALL_MOBILE_APP:'Cài đặt ngay',CALL_NOW:'Gọi ngay',WHATSAPP_MESSAGE:'Gửi tin nhắn WhatsApp',NONE:'Không dùng nút'};
export function ctas(d:string,o:string){
 if(['website','combined','webCall'].includes(d))return [o==='OUTCOME_SALES'?'SHOP_NOW':o==='OUTCOME_LEADS'?'SIGN_UP':'LEARN_MORE',...Object.keys(buttons).slice(0,10)].filter((x,i,a)=>a.indexOf(x)===i);
 if(d==='instant_form'||d==='chatForm')return ['SIGN_UP','LEARN_MORE'];
 return [({on_ad:'NONE',app:'INSTALL_MOBILE_APP',messaging:'SEND_MESSAGE',calls:'CALL_NOW',whatsapp:'WHATSAPP_MESSAGE'} as Record<string,string>)[d]||'LEARN_MORE'];
}
export const slots:Record<string,string>={feed:'Bảng tin',facebook_reels:'Reels',story:'Tin',marketplace:'Marketplace',search:'Tìm kiếm',video_feeds:'Bảng tin video'};
export function placementError(s:LauncherSettings){
 if(s.placementMode==='manual'){
  if(s.devices!=='mobile'||!s.placements||s.placements!=='facebook'&&s.placements.split(',').some(k=>!Object.hasOwn(slots,k)))return 'Chọn lại vị trí Facebook trên di động.';
 }else if(s.devices||s.placements)return 'Vị trí cũ không tương thích. Chọn lại vị trí.';
 return '';
}
export function targetWithPlacement(target:Record<string,unknown>,s:LauncherSettings){
 if(s.placementMode!=='manual')return target;
 const out={...target};
 for(const key of Object.keys(out))if(key.endsWith('_positions')||['publisher_platforms','device_platforms'].includes(key))delete out[key];
 return {...out,publisher_platforms:['facebook'],device_platforms:['mobile'],...(s.placements==='facebook'?{}:{facebook_positions:s.placements.split(',')})};
}
const goals:Record<string,string>={'Lượt chuyển đổi':'OFFSITE_CONVERSIONS','Cuộc trò chuyện':'CONVERSATIONS','Lượt nhấp liên kết':'LINK_CLICKS','Lượt xem trang đích':'LANDING_PAGE_VIEWS','Tiếp cận':'REACH','Lượt hiển thị':'IMPRESSIONS','ThruPlay':'THRUPLAY','Tương tác bài viết':'POST_ENGAGEMENT','Khách hàng tiềm năng':'LEAD_GENERATION','Cài đặt ứng dụng':'APP_INSTALLS','Lượt mua qua tin nhắn':'OFFSITE_CONVERSIONS'};
export function strategy(o:string,s:LauncherSettings){
 const d=s.destinationType,list=matrix[o]?.[d];
 if(!Object.hasOwn(matrix,o)||!Array.isArray(list))return;
 const label=s.optimization||list[0];
 if(!list.includes(label)||!Object.hasOwn(goals,label))return;
 const goal=goals[label];
 if(d==='website')return {mode:'sales',destination:'WEBSITE',goal,label} as const;
 if(d==='messaging'&&['','messenger'].includes(s.messagingChannel.toLowerCase())&&['CONVERSATIONS','OFFSITE_CONVERSIONS'].includes(goal)&&['OUTCOME_ENGAGEMENT','OUTCOME_SALES'].includes(o))return {mode:'messages',destination:'MESSENGER',goal,label} as const;
 if(d==='instant_form')return {mode:'form',destination:'ON_AD',goal,label} as const;
 if(d==='on_ad')return {mode:'social',destination:'ON_AD',goal,label} as const;
 if(d==='app'&&o==='OUTCOME_APP_PROMOTION')return {mode:'app',destination:'APP',goal,label} as const;
}
export const isImage=(s:LauncherSettings)=>['image','carousel'].includes(s.creativeFormat);
export function imageProblem(s:LauncherSettings,account:string){
 if(!isImage(s))return '';
 const hashes=s.imageHashes?.split(',')||[];
 if(!account||account!==s.imageAccount||!hashes.every(x=>/^[a-f0-9]{32}$/i.test(x))||new Set(hashes).size!==hashes.length)return 'Chọn lại ảnh từ đúng tài khoản.';
 if(s.creativeFormat==='carousel'?(hashes.length<2||hashes.length>10||s.destinationType!=='website'):hashes.length!==1)return 'Quay vòng cần 2–10 ảnh và đích Website.';
 if(['ThruPlay','Xem liên tục 2 giây'].includes(s.optimization))return 'Mục tiêu xem video cần nội dung video.';
 return '';
}
export function setupProblem(o:string,s:LauncherSettings){
 const route=strategy(o,s);
 if(!route)return 'Tổ hợp mục tiêu và đích đến này chỉ hỗ trợ lưu nháp.';
 if(route.mode==='form'&&!/^\d{1,30}$/.test(s.formId))return 'Chọn mẫu tức thì bằng ID. Kiểm tra điều khoản Leads của Trang.';
 if(route.mode==='app'&&(!/^\d{1,30}$/.test(s.appId)||!/^https:\/\/(play\.google\.com|apps\.apple\.com)\//.test(s.storeUrl)))return 'Nhập ID ứng dụng và URL Google Play hoặc App Store.';
 if(s.frequencyDays||s.frequencyCount){
  if(route.goal!=='REACH'||o!=='OUTCOME_AWARENESS'||![s.frequencyDays,s.frequencyCount].every(n=>/^[1-9]\d?$/.test(n)))return 'Giới hạn tần suất cần số lần và số ngày từ 1 đến 99 cho mục tiêu tiếp cận.';
 }
 if(s.attribution&&(!['1','7'].includes(s.attribution)||route.mode!=='sales'||route.goal!=='OFFSITE_CONVERSIONS'))return 'Chọn lại cửa sổ ghi nhận cho Website.';
 return placementError(s);
}
