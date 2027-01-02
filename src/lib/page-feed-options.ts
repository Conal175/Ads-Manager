/** Options documented for /{page-id}/feed. These do not apply to /photos or /videos. */
export const PAGE_LINK_CTA_TYPES=['BOOK_TRAVEL','DOWNLOAD','LEARN_MORE','SIGN_UP','WATCH_MORE'] as const;
export type PageLinkCta=typeof PAGE_LINK_CTA_TYPES[number];
export type PageFeedOptions={link?:string;cta?:PageLinkCta;placeId?:string;feeling?:{actionId:string;objectId:string;iconId?:string}};
const metaId=(value:unknown):value is string=>typeof value==='string'&&/^\d{1,30}$/.test(value);
export function validatePageFeedOptions(options:PageFeedOptions|undefined):string|null{
 if(options===undefined)return null;
 if(!options||typeof options!=='object'||Array.isArray(options))return 'Tùy chọn bài viết không hợp lệ.';
 if(Object.keys(options).some(k=>!['link','cta','placeId','feeling'].includes(k)))return 'Tùy chọn bài viết không được hỗ trợ.';
 if(options.link!==undefined){
  if(typeof options.link!=='string'||options.link.length>2048||options.link.trim()!==options.link)return 'Liên kết không hợp lệ.';
  try{const url=new URL(options.link);if(url.protocol!=='https:'||!url.hostname||url.username||url.password)return 'Liên kết phải là HTTPS và không chứa thông tin đăng nhập.';}catch{return 'Liên kết không hợp lệ.';}
 }
 if(options.cta!==undefined&&(!PAGE_LINK_CTA_TYPES.includes(options.cta)||!options.link))return 'Nút kêu gọi cần một liên kết HTTPS hợp lệ.';
 if(options.placeId!==undefined&&!metaId(options.placeId))return 'ID địa điểm Meta không hợp lệ.';
 if(options.feeling!==undefined){const f=options.feeling;if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!['actionId','objectId','iconId'].includes(k))||!metaId(f.actionId)||!metaId(f.objectId)||(f.iconId!==undefined&&!metaId(f.iconId)))return 'Cảm xúc cần ID hành động và đối tượng hợp lệ.';}
 return null;
}
/** Caller validates options first. Exact values must be durably reviewed before use. */
export function addPageFeedOptions(params:URLSearchParams,options:PageFeedOptions|undefined){
 if(!options)return;
 if(options.link)params.set('link',options.link);
 if(options.cta&&options.link)params.set('call_to_action',JSON.stringify({type:options.cta,value:{link:options.link}}));
 if(options.placeId)params.set('place',options.placeId);
 if(options.feeling){params.set('og_action_type_id',options.feeling.actionId);params.set('og_object_id',options.feeling.objectId);if(options.feeling.iconId)params.set('og_icon_id',options.feeling.iconId);}
}
