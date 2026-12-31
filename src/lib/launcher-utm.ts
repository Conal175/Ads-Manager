import type {LauncherSettings} from './launcher-settings';

export function trackingMode(s:LauncherSettings){
 return s.utmMode || (s.trackingUrl ? 'manual' : 'auto');
}

export function websiteTags(s:LauncherSettings,product:unknown,media:unknown){
 const mode=trackingMode(s);
 if(s.destinationType!=='website'||mode==='off')return '';
 const encode=(value:unknown)=>typeof value==='string'?encodeURIComponent(value.trim()):'';
 const defaults=[
  'utm_source={{site_source_name}}','utm_medium=paid_social','utm_campaign={{campaign.id}}',
  'utm_term={{adset.id}}','utm_content={{ad.id}}',
  ...(encode(product)?['product='+encode(product)]:[]),
  ...(encode(media)?['media_code='+encode(media)]:[])
 ];
 const seen=new Set<string>();
 try{new URL(s.destinationUrl).searchParams.forEach((_,key)=>seen.add(key.toLowerCase()))}catch{/* URL checked separately on submission */}
 return (mode==='auto'?defaults:s.trackingUrl.split('&')).filter(pair=>{
  const key=new URLSearchParams(pair).keys().next().value?.toLowerCase();
  if(!key||seen.has(key))return false;
  seen.add(key);return true;
 }).join('&');
}
