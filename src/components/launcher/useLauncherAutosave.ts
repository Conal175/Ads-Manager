'use client';
import {useCallback,useEffect,useRef,useState} from 'react';

type Remote={version:number;payload:Record<string,unknown>;updated_at:string};
type State='loading'|'choose'|'ready'|'saving'|'saved'|'conflict'|'unknown'|'unavailable';
/** One private working copy per user. Writes are serialized and compare versions. */
export function useLauncherAutosave(payload:Record<string,unknown>,revision:number,blocked:boolean,onSaved:(revision:number)=>void){
 const [state,setState]=useState<State>('loading');
 const [remote,setRemote]=useState<Remote|null>(null);
 const [tick,setTick]=useState(0);
 const version=useRef(0),savedRevision=useRef(0),inFlight=useRef(false),mounted=useRef(true),loadEpoch=useRef(0);
 const latestPayload=useRef(payload),latestRevision=useRef(revision),savedCallback=useRef(onSaved);
 latestPayload.current=payload;latestRevision.current=revision;savedCallback.current=onSaved;
 const load=useCallback(async()=>{
  const epoch=++loadEpoch.current;
  try{
   const response=await fetch('/api/launcher/autosave',{cache:'no-store'});
   if(!response.ok)throw new Error();
   const body=await response.json();if(!mounted.current || epoch!==loadEpoch.current)return;
   const draft=body.draft as Remote|null;
   if(draft && (!Number.isSafeInteger(draft.version)||draft.version<1||!draft.payload||typeof draft.payload!=='object'||Array.isArray(draft.payload)))throw new Error();
   version.current=draft?.version??0;setRemote(draft);
   setState(draft?'choose':'ready');
  }catch{if(mounted.current && epoch===loadEpoch.current)setState('unavailable');}
 },[]);
 useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;loadEpoch.current++;};},[load]);
 useEffect(()=>{
  if(blocked || !['ready','saved'].includes(state) || revision===0 || revision===savedRevision.current || inFlight.current)return;
  const timer=window.setTimeout(async()=>{
   if(inFlight.current)return;inFlight.current=true;
   const sentRevision=latestRevision.current, sentPayload=latestPayload.current;
   setState('saving');
   try{
    const res=await fetch('/api/launcher/autosave',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:version.current,payload:sentPayload})});
    if(res.status===409){if(mounted.current)setState('conflict');return;}
    if(!res.ok)throw new Error();
    const body=await res.json();
    if(!Number.isSafeInteger(body.draft?.version)||body.draft.version!==version.current+1)throw new Error();
    version.current=body.draft.version;savedRevision.current=sentRevision;
    if(mounted.current){setState('saved');savedCallback.current(sentRevision);}
   }catch{if(mounted.current)setState('unknown');}
   finally{inFlight.current=false;if(mounted.current)setTick(n=>n+1);}
  },800);
  return()=>window.clearTimeout(timer);
 },[revision,state,blocked,tick]);
 const restore=()=>{if(!remote)return null;savedRevision.current=latestRevision.current;setState('saved');return remote.payload;};
 const keep=()=>{setState('ready');setTick(n=>n+1);};
 return {state,remote,load,restore,keep};
}
