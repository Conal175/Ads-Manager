import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool} from '@/db';
import {createLauncherAutosaveHandlers} from '@/lib/launcher-autosave-handler';
export const dynamic='force-dynamic';
export const {GET,PUT}=createLauncherAutosaveHandlers({authClient,sameOrigin,resolveIdentity,pool});
