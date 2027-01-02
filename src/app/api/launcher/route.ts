import {catalogVersion} from "@/lib/catalog-version";
import { scopedResources } from "@/lib/launcher-resources";
import { authorizeApi } from "@/lib/auth/server";

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  adDrafts,
  creatives,
  metaAssets,
  metaMediaCache,
  systemSettings,
} from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { uniqueAccounts, videoReadyForAccounts } from "@/lib/launcher-account-selection";
import { ensureSeeded } from "@/lib/seed";
import { runPreflightChecks, translateMetaError } from "@/lib/meta-errors";
import { jsonError } from "@/lib/api-utils";

import { restoreObjective } from '@/lib/launcher-objectives';
import type { LauncherFlowType } from "@/types/domain";

export async function GET(req:Request) {
  const denied = await authorizeApi("operator");
  if (denied) return denied;
  try {
    await ensureSeeded();
    const {headers,unchanged}=await catalogVersion('drafts',req);
    if(unchanged)return unchanged;
    const drafts = await db
      .select()
      .from(adDrafts)
      .orderBy(desc(adDrafts.updatedAt))
      .limit(20);
    return NextResponse.json({ drafts },{headers});
  } catch (err) {
    console.error("GET /api/launcher error:", err);
    return jsonError("Lỗi tải lịch sử lên Ads.");
  }
}

export async function POST(req: NextRequest) {
  const denied = await authorizeApi("operator", true);
  if (denied) return denied;
  try {
    await ensureSeeded();
    const body = (await req.json()) as Record<string, unknown>;
    const action = body.action as "preflight" | "save_draft" | "launch";
    if (!["preflight", "save_draft", "launch"].includes(action)) return jsonError("Hành động không hợp lệ.", 400);
    const flowType = (body.flowType as LauncherFlowType) || "flow1_drive";

    const [settings] = await db.select().from(systemSettings).limit(1);
    const safetyCap = settings?.dailyBudgetSafetyCap ?? 10000000;

    const adAccountId = String(body.adAccountMetaId || "");
    const accountValues = Array.isArray(body.adAccountIds)
      ? body.adAccountIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      : adAccountId ? [adAccountId] : [];
    if (accountValues.length > 100) return jsonError("Chỉ hỗ trợ tối đa 100 tài khoản trong một bản nháp.", 400);
    const targetAccountIds = uniqueAccounts(accountValues);
    const accountKey = (id: string) => id.replace(/^act_/, "");

    const allAccounts = await db
      .select()
      .from(metaAssets)
      .where(eq(metaAssets.assetType, "ad_account"));
    const primaryAccount = allAccounts.find(
      (a) => accountKey(a.metaId) === accountKey(targetAccountIds[0] || adAccountId)
    );

    let creativeRecord = null;
    let cachedVideo = null;
    let allVideosReady = false;
    if (body.creativeId) {
      const [cr] = await db
        .select()
        .from(creatives)
        .where(eq(creatives.id, Number(body.creativeId)));
      creativeRecord = cr ?? null;

      if (creativeRecord && targetAccountIds.length) {
        const ids = targetAccountIds.flatMap(id => [accountKey(id), `act_${accountKey(id)}`]);
        const cacheHits = await db.select().from(metaMediaCache).where(and(
          eq(metaMediaCache.creativeId, creativeRecord.id),
          inArray(metaMediaCache.adAccountMetaId, ids)
        ));
        allVideosReady = videoReadyForAccounts(cacheHits, targetAccountIds);
        cachedVideo = cacheHits.find(hit => accountKey(hit.adAccountMetaId) === accountKey(targetAccountIds[0])) ?? null;
      }
    }

    const preflight = runPreflightChecks({
      flowType,
      objective: restoreObjective(body.objective),
      groupPeriod: typeof body.groupPeriod==='string' ? body.groupPeriod : '',
      groupTotal: typeof body.groupTotal==='string' ? body.groupTotal : '',
      budgetLevel: typeof body.budgetLevel === "string" ? body.budgetLevel : "",
      budgetType: typeof body.budgetType === "string" ? body.budgetType : "",
      endTime: typeof body.endTime === "string" ? body.endTime : "",
      budgetAmount: typeof body.budgetAmount === "string" ? body.budgetAmount : "",
      dailyBudget: Number(body.dailyBudget || 0),
      dailyBudgetSafetyCap: safetyCap,
      adAccountMetaId: primaryAccount?.metaId || adAccountId,
      adAccountStatus: primaryAccount?.accountStatus,
      accountStatuses: targetAccountIds.filter(Boolean).map(id => ({id, status: allAccounts.find(a => accountKey(a.metaId) === accountKey(id))?.accountStatus ?? null})),
      hasCreative: Boolean(creativeRecord),
      productCode: typeof body.productCode === "string" ? body.productCode : "",
      targetPresetCodes: Array.isArray(body.targetPresetCodes) ? body.targetPresetCodes.filter((v): v is string => typeof v === "string") : [],
      pageMetaId: String(body.pageMetaId || ""),
      ctaType: typeof body.ctaType === "string" ? body.ctaType : "",
      effectiveObjectStoryId: String(body.effectiveObjectStoryId || ""),
      creativeFileSizeMb: creativeRecord?.fileSizeMb,
      adAccountIds: targetAccountIds,
      hasCachedVideo: allVideosReady || (targetAccountIds.length===1 && typeof body.metaVideoId==="string" && /^\d{1,30}$/.test(body.metaVideoId)),
    });

    if (action === "preflight") {
      return NextResponse.json({ preflight, cachedVideo });
    }

    if (action === "save_draft") {
      const [draft] = await db
        .insert(adDrafts)
        .values({
          flowType,
          status: "draft",
          productId: body.productId ? Number(body.productId) : null,
          adAccountMetaId: primaryAccount?.metaId || adAccountId,
          pageMetaId: String(body.pageMetaId || ""),
          generatedCampaignName: String(body.generatedCampaignName || ""),
          generatedAdsetName: String(body.generatedAdsetName || ""),
          generatedAdName: String(body.generatedAdName || ""),
          payloadJson: { ...body, metaResources: scopedResources(body.metaResources,targetAccountIds,String(body.pageMetaId||""),flowType!=="flow2_post_id").map(item=>({...item,text:""})) },
        })
        .returning();

      return NextResponse.json({
        draft,
        message: "Đã lưu bản nháp thành công.",
      });
    }

    if (!preflight.canLaunch) {
      const firstErr = preflight.checks.find((c) => c.level === "error");
      let code = "100";
      let subcode: string | undefined;
      if (firstErr?.id === "cta_mismatch") subcode = "1885183";
      else if (
        firstErr?.id === "post_id_page_mismatch" ||
        firstErr?.id === "post_id_invalid"
      )
        subcode = "1487390";
      else if (firstErr?.id === "budget_min") subcode = "2446391";
      else if (firstErr?.id === "ad_account_unhealthy") code = "2635";

      const translated = translateMetaError(code, subcode, firstErr?.detail);
      return NextResponse.json(
        { ok: false, preflight, translatedError: translated },
        { status: 400 }
      );
    }

    return jsonError("Chức năng tạo quảng cáo thật chưa được kết nối. Không có quảng cáo nào được tạo trên Meta.", 501);
  } catch (err) {
    console.error("POST /api/launcher error:", err);
    return jsonError("Lỗi xử lý Trình Lên Ads.");
  }
}
