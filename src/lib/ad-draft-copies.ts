/** Copies are local draft snapshots, not Meta ads. */
export type DraftCopy={key:string;payload:Record<string,unknown>;state:'editing'|'saved'|'unknown';draftId?:number};
export function makeDraftCopies(payload:Record<string,unknown>,count:number,makeKey:()=>string):DraftCopy[]{
 if(!Number.isInteger(count)||count<1||count>5)throw Error('Chọn từ 1 đến 5 bản sao.');
 return Array.from({length:count},()=>({key:makeKey(),payload:structuredClone(payload),state:'editing'}));
}
export function updateDraftCopy(copies:DraftCopy[],key:string,patch:Record<string,unknown>):DraftCopy[]{
 return copies.map(copy=>copy.key===key&&copy.state==='editing'?{...copy,payload:{...copy.payload,...patch}}:copy);
}
