import {createHash} from 'node:crypto';

export type SaveConflict = {id:string;since:string;until:string;campaign_id?:string;media_code?:string;pulled_at?:string};
export type SaveKind = 'media'|'detail';

/** Binds a preview to its exact signed pull and ordered list of affected rows. */
export function savePreviewVersion(kind:SaveKind, snapshotSignature:string, conflicts:SaveConflict[]):string {
 return createHash('sha256').update(JSON.stringify({kind,snapshotSignature,conflicts})).digest('hex');
}

export const MAX_SAVE_CONFLICTS=500;
