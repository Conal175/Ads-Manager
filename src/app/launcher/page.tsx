"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {WorkspaceTabs} from '@/components/reports/WorkspaceTabs';
import { Lock } from "lucide-react";
import { getTodayIso } from "@/lib/format";
import { mediaAdName } from "@/lib/launcher-naming";
import { restoreLauncherDraft } from "@/lib/launcher-draft";
import { emptyLauncherSettings } from "@/lib/launcher-settings";
import { AdDraftCopies } from "@/components/launcher/AdDraftCopies";
import { LiveMetaSources, type LauncherAccount, type LauncherPage } from '@/components/launcher/LiveMetaSources';
import { MetaPostPicker } from "@/components/launcher/MetaPostPicker";
import { CampaignPicker } from "@/components/launcher/CampaignPicker";
import { AdvancedAdSettings } from "@/components/launcher/AdvancedAdSettings";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { LauncherFormSection } from "@/components/launcher/LauncherFormSection";
import { PreflightAndNamingPanel } from "@/components/launcher/PreflightAndNamingPanel";
import { PresetsManagerSection } from "@/components/launcher/PresetsManagerSection";
import { DraftsHistorySection } from "@/components/launcher/DraftsHistorySection";
import type { PreflightCheckItem, TranslatedMetaError } from "@/lib/meta-errors";
import type {
  AdDraftDTO,
  AdPresetDTO,
  CreativeDTO,
  LauncherFlowType,
  MetaAssetDTO,
  MetaPostDTO,
} from "@/types/domain";

function LauncherInner() {
  const searchParams = useSearchParams();

  const [mainTab, setMainTab] = useState<"builder" | "presets" | "drafts">(
    "builder"
  );
  const [copySaving,setCopySaving]=useState(false);
  const [flowType, setFlowType] = useState<LauncherFlowType>("flow1_drive");

  const [productsList, setProductsList] = useState<
    Array<{ id: number; code: string; name: string }>
  >([]);
  const [adAccounts, setAdAccounts] = useState<MetaAssetDTO[]>([]);
  const [fanpages, setFanpages] = useState<MetaAssetDTO[]>([]);
  const [liveAccounts,setLiveAccounts]=useState<LauncherAccount[]|null>(null);
  const [livePages,setLivePages]=useState<LauncherPage[]|null>(null);
  const [creativesList, setCreativesList] = useState<CreativeDTO[]>([]);
  const [postsList, setPostsList] = useState<MetaPostDTO[]>([]);
  const [presetsList, setPresetsList] = useState<AdPresetDTO[]>([]);
  const [draftsList, setDraftsList] = useState<AdDraftDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [productCode, setProductCode] = useState("");
  const [objective, setObjective] = useState<
    "MESSAGES" | "CONVERSIONS" | "TRAFFIC"
  >("MESSAGES");
  const [adAccountMetaId, setAdAccountMetaId] = useState("");
  const [multiAccountIds, setMultiAccountIds] = useState<string[]>([]);
  const [pageMetaId, setPageMetaId] = useState("");
  const [creativeId, setCreativeId] = useState<string>("");
  const [effectiveObjectStoryId, setEffectiveObjectStoryId] = useState("");
  const [selectedTargetCodes, setSelectedTargetCodes] = useState<string[]>([]);
  const [messagePresetCode, setMessagePresetCode] = useState("");
  const [copyVersion, setCopyVersion] = useState("BanChuA");
  const [primaryText, setPrimaryText] = useState("");
  const [headline, setHeadline] = useState("");
  const [ctaType, setCtaType] = useState("SEND_MESSAGE");
  const [dailyBudget, setDailyBudget] = useState(0);
  const [advancedSettings, setAdvancedSettings] = useState(emptyLauncherSettings);

  const [preflightChecks, setPreflightChecks] = useState<PreflightCheckItem[]>(
    []
  );
  const [canLaunch, setCanLaunch] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchSteps, setLaunchSteps] = useState<
    Array<{ step: string; status: string; detail: string }>
  >([]);
  const [translatedError, setTranslatedError] =
    useState<TranslatedMetaError | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [newPreset, setNewPreset] = useState({
    presetType: "target" as "target" | "message",
    code: "TGT_MOI_2545",
    name: "Nữ 25-45 Toàn quốc (Loại trừ Audience Network)",
    configJson: JSON.stringify(
      {
        geo_locations: { countries: ["VN"] },
        age_min: 25,
        age_max: 45,
        genders: [2],
        publisher_platforms: ["facebook", "instagram"],
        facebook_positions: ["feed", "facebook_reels"],
      },
      null,
      2
    ),
  });

  const loadAll = useCallback(async () => {
    try {
      const [assetsRes, crRes, presetsRes, draftsRes] = await Promise.all([
        fetch("/api/assets"),
        fetch("/api/creatives"),
        fetch("/api/presets"),
        fetch("/api/launcher"),
      ]);
      if (![assetsRes, crRes, presetsRes, draftsRes].every(res => res.ok)) throw new Error("Không thể tải đầy đủ dữ liệu đã lưu. Hãy thử làm mới lại.");
      const assetsJson = await assetsRes.json();
      const crJson = await crRes.json();
      const presetsJson = await presetsRes.json();
      const draftsJson = await draftsRes.json();

      const allAssets: MetaAssetDTO[] = assetsJson.assets || [];
      setAdAccounts(allAssets.filter((a) => a.assetType === "ad_account"));
      setFanpages(allAssets.filter((a) => a.assetType === "fanpage"));
      setProductsList(crJson.products || []);
      setCreativesList(crJson.creatives || []);
      setPostsList(crJson.posts || []);
      setPresetsList(presetsJson.presets || []);
      setDraftsList(draftsJson.drafts || []);

    } catch (error) {
      setBanner(error instanceof Error ? error.message : "Không thể tải dữ liệu đã lưu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const qFlow = searchParams.get("flow");
    const qPostId = searchParams.get("postId");
    const qProduct = searchParams.get("product");
    const qCreativeId = searchParams.get("creativeId");
    const qAdAccount = searchParams.get("adAccount");
    const qTab = searchParams.get("tab");

    if (qTab === "presets") setMainTab("presets");
    if (
      qFlow === "flow1_drive" ||
      qFlow === "flow2_post_id" ||
      qFlow === "flow3_video_id"
    ) {
      setFlowType(qFlow);
    }
    if (qPostId) {
      setEffectiveObjectStoryId(qPostId);
      const prefix = qPostId.split("_")[0];
      if (prefix) setPageMetaId(prefix);
    }
    if (qProduct) setProductCode(qProduct);
    if (qCreativeId) setCreativeId(qCreativeId);
    if (qAdAccount) setAdAccountMetaId(qAdAccount);
  }, [searchParams]);

  const campaignLookupAccount = (flowType==='flow2_post_id' ? (multiAccountIds.length===1?multiAccountIds[0]:'') : adAccountMetaId).replace(/^act_/, '');

  const selectedCreative = useMemo(
    () =>
      creativesList.find((c) => String(c.id) === String(creativeId)) ?? null,
    [creativesList, creativeId]
  );

  const eligibleCreative = selectedCreative && selectedCreative.mediaType.toLowerCase() === 'video' && (flowType !== 'flow3_video_id' || selectedCreative.mediaCache.some(m => m.adAccountMetaId.replace(/^act_/, '') === adAccountMetaId.replace(/^act_/, '') && !!m.metaVideoId?.trim() && m.encodingStatus === 'ready')) ? selectedCreative : null;
  const effectiveCreativeId = flowType === 'flow2_post_id' ? '' : eligibleCreative ? String(eligibleCreative.id) : '';

  const dateCompact = getTodayIso().replaceAll("-", "");
  const primaryTargetCode = selectedTargetCodes[0] || "TGT_BROAD";


  const generatedCampaignName = `${productCode}_${objective}_${dateCompact}_${primaryTargetCode}`;
  const generatedAdsetName = `${productCode}_${primaryTargetCode}_${Math.round(
    dailyBudget / 1000
  )}K_PAUSED`;
  const postCreativeId = postsList.find((p) => p.effectiveObjectStoryId === effectiveObjectStoryId)?.creativeId;
  const nameCreative = flowType === "flow2_post_id"
    ? creativesList.find((c) => c.id === postCreativeId)
    : eligibleCreative;
  const generatedAdName = nameCreative
    ? mediaAdName(productCode, nameCreative.creativeCode, nameCreative.mediaType, nameCreative.fileName) ?? "Chưa xác định được tên quảng cáo từ file Drive"
    : "Chọn media có tên file Drive để tạo tên quảng cáo";

  const buildPayload = useCallback(() => {
    const prod = productsList.find((p) => p.code === productCode);
    return {
      flowType,
      productId: prod?.id,
      productCode,
      objective,
      adAccountMetaId:
        flowType === "flow2_post_id"
          ? multiAccountIds[0] || ""
          : adAccountMetaId,
      adAccountIds:
        flowType === "flow2_post_id" ? multiAccountIds : [adAccountMetaId],
      pageMetaId,
      creativeId: effectiveCreativeId ? Number(effectiveCreativeId) : undefined,
      effectiveObjectStoryId: flowType === "flow2_post_id" ? effectiveObjectStoryId : "",
      targetPresetCodes: selectedTargetCodes,
      messagePresetCode: objective === "MESSAGES" && flowType !== "flow2_post_id" ? messagePresetCode : "",
      copyVersion: flowType === "flow2_post_id" ? "" : copyVersion,
      primaryText: flowType === "flow2_post_id" ? "" : primaryText,
      headline: flowType === "flow2_post_id" ? "" : headline,
      ctaType,
      dailyBudget,
      advancedSettings,
      generatedCampaignName,
      generatedAdsetName,
      generatedAdName,
    };
  }, [
    productsList,
    productCode,
    flowType,
    objective,
    multiAccountIds,
    adAccountMetaId,
    pageMetaId,
    effectiveCreativeId,
    effectiveObjectStoryId,
    selectedTargetCodes,
    messagePresetCode,
    copyVersion,
    primaryText,
    headline,
    ctaType,
    dailyBudget,
    advancedSettings,
    generatedCampaignName,
    generatedAdsetName,
    generatedAdName,
  ]);

  // Only fields consumed by server preflight should trigger a new request.
  // Free-text copy and planning-only settings are not checked by that endpoint.
  const preflightPayload = useMemo(() => ({
    flowType, objective, dailyBudget, productCode, pageMetaId, ctaType,
    adAccountMetaId: flowType === "flow2_post_id" ? multiAccountIds[0] || "" : adAccountMetaId,
    adAccountIds: flowType === "flow2_post_id" ? multiAccountIds : [adAccountMetaId],
    creativeId: effectiveCreativeId ? Number(effectiveCreativeId) : undefined,
    effectiveObjectStoryId: flowType === "flow2_post_id" ? effectiveObjectStoryId : "", targetPresetCodes: selectedTargetCodes,
  }), [flowType,objective,dailyBudget,productCode,pageMetaId,ctaType,multiAccountIds,adAccountMetaId,effectiveCreativeId,effectiveObjectStoryId,selectedTargetCodes]);
  const preflightRequest = useRef(0);
  useEffect(() => {
    const id = ++preflightRequest.current;
    const controller = new AbortController();
    setCanLaunch(false);
    setPreflightChecks([]);
    if (loading) return () => { controller.abort(); preflightRequest.current++; };
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/launcher", {method:"POST", headers:{"Content-Type":"application/json"}, signal:controller.signal, body:JSON.stringify({action:"preflight", ...preflightPayload})});
        const json = await res.json();
        if (controller.signal.aborted || id !== preflightRequest.current) return;
        if (!res.ok) throw new Error(json.error || "Không thể kiểm tra nội bộ.");
        setPreflightChecks(json.preflight?.checks || []);
        setCanLaunch(Boolean(json.preflight?.canLaunch));
      } catch (error) {
        if (!controller.signal.aborted && id === preflightRequest.current) { setCanLaunch(false); setBanner(error instanceof Error ? error.message : "Không thể kiểm tra nội bộ."); }
      }
    }, 350);
    return () => {clearTimeout(timer);controller.abort();preflightRequest.current++;};
  }, [loading,preflightPayload]);

  const handleSaveDraft = async () => {
    setBanner(null);
    try {
      const res = await fetch("/api/launcher", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"save_draft",...buildPayload()})});
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể lưu bản nháp.");
      setBanner(json.message || "Đã lưu bản nháp.");
      await loadAll();
    } catch (error) { setBanner(error instanceof Error ? error.message : "Không thể lưu bản nháp."); }
  };

  const handleLaunchPaused = async () => {
    setLaunching(true);
    setTranslatedError(null);
    setLaunchSteps([]);
    setBanner(null);
    try {
      const res = await fetch("/api/launcher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "launch", ...buildPayload() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner(json.error || "Không thể tạo quảng cáo.");
        setTranslatedError(json.translatedError || null);
        if (json.preflight?.checks) setPreflightChecks(json.preflight.checks);
      } else {
        setLaunchSteps(json.steps || []);
        setBanner(json.message);
        await loadAll();
      }
    } finally {
      setLaunching(false);
    }
  };

  const handleCreatePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPreset),
    });
    if (res.ok) {
      setBanner(`Đã lưu mẫu cấu hình ${newPreset.code} vào thư viện Presets.`);
      await loadAll();
    } else {
      const json = await res.json();
      setBanner(json.error || "Lỗi lưu mẫu.");
    }
  };

  const handleDeletePreset = async (id: number) => {
    const preset=presetsList.find(p=>p.id===id);
    if(!preset || !window.confirm(`Xóa mẫu “${preset.code} — ${preset.name}” khỏi thư viện dùng chung?`)) return;
    try {
      const res=await fetch(`/api/presets?id=${id}`, { method: "DELETE" });
      if(!res.ok){const json=await res.json();throw new Error(json.error||"Không thể xóa mẫu.");}
      setPresetsList(prev=>prev.filter(p=>p.id!==id));
      setBanner(`Đã xóa mẫu ${preset.code}. Những bản nháp tham chiếu mẫu này cần được kiểm tra lại.`);
    } catch(error){setBanner(error instanceof Error?error.message:"Không thể xóa mẫu.");}
  };

  return (
    <div className="space-y-6">
      <WorkspaceTabs active="launcher"/>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Chuẩn bị quảng cáo · 3 nguồn
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chuẩn bị tên, kiểm tra dữ liệu đã lưu và lưu nháp. Chưa tạo quảng cáo trên Meta.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
          <button
            disabled={copySaving}
            onClick={() => setMainTab("builder")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              mainTab === "builder"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Trình tạo Ads (3 Luồng)
          </button>
          <button
            disabled={copySaving}
            onClick={() => setMainTab("presets")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              mainTab === "presets"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Thư viện Presets ({presetsList.length})
          </button>
          <button
            disabled={copySaving}
            onClick={() => setMainTab("drafts")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              mainTab === "drafts"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Nháp & Lịch sử ({draftsList.length})
          </button>
        </div>
      </div>

      <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-xs text-emerald-900">
        <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          <strong>Chưa kết nối tạo quảng cáo thật:</strong> Màn hình chỉ hỗ trợ chuẩn bị và lưu nháp; chưa tạo chiến dịch trên Meta. Kiểm tra bên dưới chỉ dựa trên dữ liệu ứng dụng, không xác nhận quyền hoặc cấu hình với Meta.
        </span>
      </div>

      <details className="rounded-xl border bg-white p-4 text-sm space-y-2">
        <summary className="cursor-pointer font-semibold">Dữ liệu đã lưu trên web</summary>
        <p>Đang dùng {productsList.length} sản phẩm · {creativesList.length} media · {adAccounts.length} tài khoản · {fanpages.length} Fanpage · {postsList.length} bài viết · {presetsList.length} mẫu đã lưu. Đây là số lượng đã lưu, không bao gồm danh sách Meta vừa tải; dữ liệu có thể chưa mới.</p>
        <button type="button" disabled={loading} onClick={() => { setLoading(true); void loadAll(); }} className="rounded-lg border px-3 py-2 disabled:opacity-50">{loading ? 'Đang tải…' : 'Làm mới dữ liệu đã lưu'}</button>
        <p className="text-xs text-slate-500">Làm mới chỉ đọc dữ liệu ứng dụng; không đồng bộ hay tạo quảng cáo trên Meta.</p>
      </details>
      <FeedbackBanner
        message={banner}
        variant="info"
        onClose={() => setBanner(null)}
      />

      {mainTab === "builder" && (
        <>
        <LauncherFormSection
          metaPostsPanel={/^\d{1,30}$/.test(pageMetaId)?<MetaPostPicker key={pageMetaId} pageId={pageMetaId} onChoose={setEffectiveObjectStoryId}/>:<p className="text-xs text-slate-500">Chọn Fanpage để xem bài viết Meta đã lưu.</p>}
          advancedSettings={advancedSettings}
          onChangeAdvancedSettings={setAdvancedSettings}
          copiesPanel={<AdDraftCopies getSource={buildPayload} creatives={creativesList} posts={postsList} onSaved={loadAll} onBusyChange={setCopySaving}/>}
          campaignMode={advancedSettings.campaignMode}
          campaignId={advancedSettings.campaignId}
          onChangeCampaignMode={value=>setAdvancedSettings(prev=>({...prev,campaignMode:value,campaignAccountId:''}))}
          onChangeCampaignId={value=>setAdvancedSettings(prev=>({...prev,campaignId:value,campaignAccountId:''}))}
          campaignLookupPanel={<>
            {/^\d{1,30}$/.test(campaignLookupAccount) && <CampaignPicker key={campaignLookupAccount} accountId={campaignLookupAccount} onChoose={id=>{setAdvancedSettings(prev=>({...prev,campaignMode:"existing",campaignId:id,campaignAccountId:campaignLookupAccount}));setBanner(`Đã chọn chiến dịch ${id} cho bản nháp. Cần xác minh lại tài khoản và mục tiêu trước khi tạo quảng cáo.`);}}/>}
            {flowType === "flow2_post_id" && multiAccountIds.length > 1 && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Chọn một tài khoản để tra cứu chiến dịch. Không áp dụng một ID chiến dịch cho nhiều tài khoản.</p>}
            {advancedSettings.campaignId && <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">{advancedSettings.campaignAccountId && advancedSettings.campaignAccountId===campaignLookupAccount ? `ID chiến dịch đã được chọn từ danh sách của tài khoản ${campaignLookupAccount}; vẫn cần xác minh lại trước khi tạo.` : 'ID chiến dịch nhập tay hoặc thuộc tài khoản khác/chưa xác định. Hãy chọn lại đúng tài khoản và kiểm tra chiến dịch trước khi sử dụng.'}</p>}
          </>}
          sourcesPanel={<LiveMetaSources onAccounts={(items,restored)=>{setLiveAccounts(items);if(!restored){setAdAccountMetaId("");setMultiAccountIds([]);}}} onPages={(items,restored)=>{setLivePages(items);if(!restored)setPageMetaId("");}}/>}
          flowType={flowType}
            onChangeFlowType={(f) => {
              setFlowType(f);
              setTranslatedError(null);
              setLaunchSteps([]);
            }}
            productsList={productsList}
            productCode={productCode}
            onChangeProductCode={setProductCode}
            objective={objective}
            onChangeObjective={setObjective}
            dailyBudget={dailyBudget}
            onChangeDailyBudget={setDailyBudget}
            adAccounts={liveAccounts ?? adAccounts}
            adAccountMetaId={adAccountMetaId}
            onChangeAdAccountMetaId={setAdAccountMetaId}
            multiAccountIds={multiAccountIds}
            onToggleMultiAccount={(metaId) =>
              setMultiAccountIds((prev) =>
                prev.includes(metaId)
                  ? prev.filter((x) => x !== metaId)
                  : [...prev, metaId]
              )
            }
            fanpages={livePages ?? fanpages}
            pageMetaId={pageMetaId}
            onChangePageMetaId={setPageMetaId}
            ctaType={ctaType}
            onChangeCtaType={setCtaType}
            postsList={postsList}
            effectiveObjectStoryId={effectiveObjectStoryId}
            onChangeEffectiveObjectStoryId={setEffectiveObjectStoryId}
            creativesList={creativesList}
            creativeId={creativeId}
            onChangeCreativeId={setCreativeId}
            copyVersion={copyVersion}
            onChangeCopyVersion={setCopyVersion}
            headline={headline}
            onChangeHeadline={setHeadline}
            primaryText={primaryText}
            onChangePrimaryText={setPrimaryText}
            targetPresets={presetsList.filter((p) => p.presetType === "target")}
            selectedTargetCodes={selectedTargetCodes}
            onToggleTargetPreset={(code) => {
              if (flowType === "flow2_post_id") {
                setSelectedTargetCodes((prev) =>
                  prev.includes(code)
                    ? prev.length > 1
                      ? prev.filter((x) => x !== code)
                      : prev
                    : [...prev, code]
                );
              } else {
                setSelectedTargetCodes([code]);
              }
            }}
            messagePresets={presetsList.filter(
              (p) => p.presetType === "message"
            )}
            messagePresetCode={messagePresetCode}
            onChangeMessagePresetCode={setMessagePresetCode}

        />
        {flowType !== "flow2_post_id" && selectedTargetCodes.length > 1 && <p role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Bản soạn đang giữ nhiều mẫu target từ luồng Post ID. Luồng hiện tại chỉ dùng một mẫu; hãy chọn lại một mẫu trước khi tiếp tục.</p>}
        <AdvancedAdSettings settings={advancedSettings} onChange={setAdvancedSettings} flowType={flowType} objective={objective}/>
        <details id="ad-review" className="scroll-mt-4 rounded-xl border border-teal-200 bg-white p-5"><summary className="cursor-pointer font-semibold">Rà soát thông tin cơ bản của bản nháp</summary><p className="mt-2 text-sm text-amber-800">Chỉ là tóm tắt dữ liệu đang nhập, chưa xác minh trên Meta và không phải xác nhận đăng. Thiết lập chi tiết được nhập trong các bảng phía trên.</p><dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">{[
          ['Luồng',flowType],['Sản phẩm',productCode],['Mục tiêu',objective],['Tài khoản',flowType==='flow2_post_id'?multiAccountIds.join(', '):adAccountMetaId],['Trang',pageMetaId],['Ngân sách ngày / nhóm (VNĐ)',String(dailyBudget)],['CTA tham khảo',ctaType],...(flowType==='flow2_post_id' ? [['Post ID',effectiveObjectStoryId]] : [['Video trong kho',eligibleCreative?`${eligibleCreative.creativeCode} · ${eligibleCreative.fileName}`:'Chưa chọn video hợp lệ'],['Tiêu đề',headline],['Nội dung chính',primaryText]]),['Mẫu target',selectedTargetCodes.join(', ')],...(objective==='MESSAGES' && flowType!=='flow2_post_id' ? [['Mẫu tin nhắn',messagePresetCode]] : []),['Tên chiến dịch tự động',generatedCampaignName],['Tên nhóm tự động',generatedAdsetName],['Tên quảng cáo tự động',generatedAdName]
        ].map(([label,value])=><div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap break-words">{value||'Chưa thiết lập'}</dd></div>)}</dl></details>
            <PreflightAndNamingPanel
              generatedCampaignName={generatedCampaignName}
              generatedAdsetName={generatedAdsetName}
              generatedAdName={generatedAdName}
              preflightChecks={preflightChecks}
              canLaunch={canLaunch}
              translatedError={translatedError}
              launching={launching}
              launchSteps={launchSteps}
              onSaveDraft={handleSaveDraft}
              onLaunchPaused={handleLaunchPaused}
            />
        </>
      )}

      {mainTab === "presets" && (
        <PresetsManagerSection
          presetsList={presetsList}
          newPreset={newPreset}
          onChangeNewPreset={setNewPreset}
          onCreatePreset={handleCreatePreset}
          onDeletePreset={handleDeletePreset}
        />
      )}

      {mainTab === "drafts" && (
        <DraftsHistorySection
          draftsList={draftsList}
          onLoadDraft={(d) => {
            if(!window.confirm("Nạp bản nháp này? Các thay đổi chưa lưu trên biểu mẫu hiện tại sẽ bị thay thế."))return;
            const p = restoreLauncherDraft(d.flowType, d.payloadJson);
            setFlowType(p.flowType);setProductCode(p.productCode);setObjective(p.objective);
            setAdAccountMetaId(p.adAccountMetaId);setMultiAccountIds(p.adAccountIds);setPageMetaId(p.pageMetaId);
            setCreativeId(p.creativeId);setEffectiveObjectStoryId(p.effectiveObjectStoryId);
            setSelectedTargetCodes(p.targetPresetCodes);setMessagePresetCode(p.messagePresetCode);
            setCopyVersion(p.copyVersion);setPrimaryText(p.primaryText);setHeadline(p.headline);
            setCtaType(p.ctaType);setDailyBudget(p.dailyBudget);setAdvancedSettings(p.advancedSettings);
            setTranslatedError(null);setLaunchSteps([]);
            setMainTab("builder");
            setBanner(`Đã nạp lại cấu hình từ bản ghi #${d.id}.`);
          }}
        />
      )}
    </div>
  );
}

export default function LauncherPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 bg-white rounded-xl border border-slate-200 animate-pulse" />
      }
    >
      <LauncherInner />
    </Suspense>
  );
}
