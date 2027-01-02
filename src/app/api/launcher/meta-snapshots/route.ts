import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool} from '@/db';
import {graphAds} from '@/lib/meta-ad-management';
import {createPageReader} from '@/lib/meta-pages';
import {createLauncherSnapshotsHandler} from '@/lib/launcher-meta-snapshots-handler';
export const dynamic='force-dynamic';
export const POST=createLauncherSnapshotsHandler({authClient,sameOrigin,resolveIdentity,pool,graphAds,createPageReader,env:process.env});
