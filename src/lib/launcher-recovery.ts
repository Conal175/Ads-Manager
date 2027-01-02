/** A temporary, tab-local recovery copy. It is not a server draft or publish job. */
export const LAUNCHER_RECOVERY_KEY = 'launcher-recovery-v1';
export type LauncherRecovery = { version: 1; savedAt: string; flowType: string; payload: Record<string, unknown> };

export function parseLauncherRecovery(raw: string | null): LauncherRecovery | null {
 if (!raw || raw.length > 500_000) return null;
 try {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (item.version !== 1 || typeof item.savedAt !== 'string' || !Number.isFinite(Date.parse(item.savedAt)) ||
      !['flow1_drive','flow2_post_id','flow3_video_id'].includes(String(item.flowType)) ||
      !item.payload || typeof item.payload !== 'object' || Array.isArray(item.payload)) return null;
  return item as LauncherRecovery;
 } catch { return null; }
}
