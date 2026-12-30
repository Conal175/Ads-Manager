"use client";
import {LaunchBoard} from '@/components/launcher/LaunchBoard';
import {changeScope,type Entry,type Level} from '@/lib/launcher-board';
import {generatedName} from '@/lib/report-identity';
import {PersonalTemplates} from '@/components/launcher/PersonalTemplates';

import "./launcher.css";
import {MetaSubmit} from "@/components/launcher/MetaSubmit";
import {salesErrors} from "@/lib/paused-plan";
import {GreetingEditor} from '@/components/launcher/GreetingEditor';
import {ScopedPicker} from "@/components/launcher/ScopedPicker";
import {scopedResources,type Resource} from "@/lib/launcher-resources";
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { estimateDraftBudget } from "@/lib/launcher-estimate";
import { Lock, RefreshCw } from "lucide-react";
import { getTodayIso } from "@/lib/format";
import { mediaAdName } from "@/lib/launcher-naming";
import { restoreLauncherDraft } from "@/lib/launcher-draft";
import { restoreSelectedAccountIds, uniqueAccounts, videoReadyForAccounts } from "@/lib/launcher-account-selection";
import { LAUNCHER_RECOVERY_KEY, parseLauncherRecovery, type LauncherRecovery } from "@/lib/launcher-recovery";
import type { LauncherObjective } from '@/lib/launcher-objectives';
import {campaignTemplate,quickDefaults,quickSteps,quickIndex} from "@/lib/launcher-quick";
import { AdDraftCopies } from "@/components/launcher/AdDraftCopies";
import { LiveMetaSources, type LauncherAccount, type LauncherPage } from '@/components/launcher/LiveMetaSources';
import { MetaPostPicker } from "@/components/launcher/MetaPostPicker";
import { CampaignPicker } from "@/components/launcher/CampaignPicker";
import { AdvancedAdSettings, getAdvancedDraftIssues } from "@/components/launcher/AdvancedAdSettings";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { LauncherFormSection } from "@/components/launcher/LauncherFormSection";
import { PreflightAndNamingPanel } from "@/components/launcher/PreflightAndNamingPanel";
import { LauncherNavigation, launcherSteps, goToLauncherTarget } from "@/components/launcher/LauncherNavigation";
import {useLauncherAutosave} from "@/components/launcher/useLauncherAutosave";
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
  const [board,setBoard]=useState<Entry[]>([]);
  const [copySaving,setCopySaving]=useState(false);
  const [quick,setQuick]=useState(true);
  const [selectedStep,setSelectedStep]=useState(0);
  const [templateLabel,setTemplateLabel]=useState("Mông Cổ · Messenger");
  const [summaryOpen,setSummaryOpen]=useState(true);
  const reviewFrom=useRef(3);
  const [visitedSteps,setVisitedSteps]=useState<number[]>([0]);
  const pendingTarget = useRef<string | null>(null);
  const mobileSteps = useRef<HTMLDetailsElement>(null);
  const navigateStep = (step:number, target?:string) => {
    if(step===5&&selectedStep!==5)reviewFrom.current=selectedStep;
    mobileSteps.current?.removeAttribute("open");
    setVisitedSteps(prev=>prev.includes(step)?prev:[...prev,step]);
    pendingTarget.current = target || (step===5?"review-start":launcherSteps[step].target);
    if (selectedStep === step) { goToLauncherTarget(pendingTarget.current); pendingTarget.current = null; }
    else setSelectedStep(step);
  };
  useEffect(() => { if (pendingTarget.current) { goToLauncherTarget(pendingTarget.current); pendingTarget.current = null; } }, [selectedStep]);
  const [draftDirty, setDraftDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle"|"saving"|"saved"|"error">("idle");
  const editRevision = useRef(0);
  const [editSignal, setEditSignal] = useState(0);
  const savingDraft = useRef(false);
  const markEdited = () => { editRevision.current++; setEditSignal(editRevision.current); setDraftDirty(true); setSaveState('idle'); setRecoveryDirty(true); };
  useEffect(() => {
    if (!draftDirty && saveState !== 'saving') return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    const leave = (event:Event) => {
      if (!window.confirm('Bản soạn chưa lưu xong. Vẫn rời trang?')) event.preventDefault();
    };
    window.addEventListener('launcher:leave',leave);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('launcher:leave',leave);
    };
  }, [draftDirty, saveState]);
  const [recoveryState, setRecoveryState] = useState<"loading" | "prompt" | "ready" | "unavailable">("loading");
  const [recovery, setRecovery] = useState<LauncherRecovery | null>(null);
  const [recoveryDirty, setRecoveryDirty] = useState(false);
  const recoveryPayload = useRef<Record<string, unknown> | null>(null);
  const recoveryDirtyRef = useRef(false);
  useEffect(() => {
    try {
      const saved = parseLauncherRecovery(sessionStorage.getItem(LAUNCHER_RECOVERY_KEY));
      setRecovery(saved);
      setRecoveryState(saved ? "prompt" : "ready");
    } catch { setRecoveryState("unavailable"); }
  }, []);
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
  const [objective, setObjective] = useState<LauncherObjective>("OUTCOME_ENGAGEMENT");
  const [multiAccountIds, setMultiAccountIds] = useState<string[]>([]);
  const adAccountMetaId = multiAccountIds[0] || "";
  const [pageMetaId, setPageMetaId] = useState("");
  const [creativeId, setCreativeId] = useState<string>("");
  const [effectiveObjectStoryId, setEffectiveObjectStoryId] = useState("");
  const [selectedTargetCodes, setSelectedTargetCodes] = useState<string[]>([]);
  const [localMessage, setMessagePresetCode] = useState("");
  const [resources,setResources]=useState<Resource[]>([]);
  const [presetPage,setPresetPage]=useState("");
  const [copyVersion, setCopyVersion] = useState("BanChuA");
  const [primaryText, setPrimaryText] = useState("");
  const [headline, setHeadline] = useState("");
  const [ctaType, setCtaType] = useState("SEND_MESSAGE");
  const [dailyBudget, setDailyBudget] = useState(0);
  const [advancedSettings, setAdvancedSettings] = useState(()=>quickDefaults());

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
    const video=searchParams.get('sourceVideo');
    if(video&&/^\d+$/.test(video)&&qAdAccount){
      setFlowType('flow3_video_id');setAdvancedSettings(x=>({...x,metaVideoId:video,videoAccount:qAdAccount.replace(/^act_/, '')}));setSelectedStep(3);
    }
    if (qPostId) {
      setEffectiveObjectStoryId(qPostId);
      const prefix = qPostId.split("_")[0];
      if (prefix) setPageMetaId(prefix);
    }
    if (qCreativeId || qPostId) setSelectedStep(3);
    if (qProduct) setProductCode(qProduct);
    if (qCreativeId) setCreativeId(qCreativeId);
    if (qAdAccount) setMultiAccountIds([qAdAccount]);
  }, [searchParams]);

  const mediaFromReport = useRef("");
  useEffect(()=>{
    const code=searchParams.get('mediaCode');
    if(!code||loading||mediaFromReport.current===code||draftDirty)return;
    mediaFromReport.current=code;
    const matches=creativesList.filter(c=>c.creativeCode===code && c.mediaType.toLowerCase()==='video');
    if(matches.length===1){
      setCreativeId(String(matches[0].id));setProductCode(matches[0].product?.code||'');
      setFlowType(videoReadyForAccounts(matches[0].mediaCache,multiAccountIds)?'flow3_video_id':'flow1_drive');
      setSelectedStep(3);
    }else setBanner('Không xác định được một video duy nhất cho mã '+code+'. Hãy chọn trong Thư viện.');
  },[searchParams,loading,creativesList,draftDirty,multiAccountIds]);

  const campaignLookupAccount = (multiAccountIds.length===1?multiAccountIds[0]:'').replace(/^act_/, '');

  const selectedCreative = useMemo(
    () =>
      creativesList.find((c) => String(c.id) === String(creativeId)) ?? null,
    [creativesList, creativeId]
  );

  useEffect(()=>{
    if(!quick || !selectedCreative || flowType==='flow2_post_id' || loading)return;
    const next=videoReadyForAccounts(selectedCreative.mediaCache,multiAccountIds)?'flow3_video_id':'flow1_drive';
    if(flowType!==next)setFlowType(next);
  },[quick,selectedCreative,flowType,loading,multiAccountIds]);
  const eligibleCreative = selectedCreative && selectedCreative.mediaType.toLowerCase() === 'video' && (flowType !== 'flow3_video_id' || videoReadyForAccounts(selectedCreative.mediaCache, multiAccountIds)) ? selectedCreative : null;
  const effectiveCreativeId = flowType === 'flow2_post_id' ? '' : eligibleCreative ? String(eligibleCreative.id) : '';

  const dateCompact = getTodayIso().replaceAll("-", "");
  const lifetimeGroup = advancedSettings.budgetLevel==='adset' && advancedSettings.groupPeriod==='lifetime';
  const pageAtGroup = advancedSettings.destinationType==='messaging' || (!advancedSettings.destinationType && objective==='MESSAGES');
  const messenger=pageAtGroup && (!advancedSettings.messagingChannel || advancedSettings.messagingChannel.toLowerCase()==='messenger') && flowType!=='flow2_post_id';
  const activeResources=useMemo(()=>scopedResources(resources,multiAccountIds,pageMetaId,messenger),[resources,multiAccountIds,pageMetaId,messenger]);
  const messages=presetsList.filter(p=>p.presetType==='message' && (!p.configJson?.pageMetaId || p.configJson.pageMetaId===pageMetaId));
  const messagePresetCode=messenger && messages.some(p=>p.code===localMessage)?localMessage:'';
  const accounts=uniqueAccounts(multiAccountIds).map(id=>id.replace(/^act_/,''));
  const audienceSelections=activeResources.filter(x=>x.kind==='audiences');
  const allScoped=accounts.length>0&&accounts.length===audienceSelections.length;
  function selectResource(account:string,audience:boolean,value?:Resource){
    markEdited();
    const kept=activeResources.filter(x=>audience?x.kind!=='audiences'||x.account!==account:x.kind==='audiences');
    if(value){
      if(audience)setSelectedTargetCodes([]);else setMessagePresetCode('');
      kept.push(value);
    }
    setResources(kept);
  }
  const accountLabel=(id:string)=>(liveAccounts??adAccounts).find(x=>x.metaId.replace(/^act_/,'')===id)?.name||id;
  const videoActive=!!advancedSettings.metaVideoId && campaignLookupAccount===advancedSettings.videoAccount && flowType!=='flow2_post_id';
  const videoPanel=campaignLookupAccount && flowType!=='flow2_post_id'?<ScopedPicker key={'video'+campaignLookupAccount} kind="videos" account={campaignLookupAccount} label="Video từ TKQC · dùng khi tạo trên Meta" selected={videoActive?{kind:'videos',account:campaignLookupAccount,page:'',text:'',id:advancedSettings.metaVideoId,name:'Video '+advancedSettings.metaVideoId}:undefined} onSelect={v=>{markEdited();setCreativeId('');setFlowType(v?'flow3_video_id':'flow1_drive');setAdvancedSettings(s=>({...s,metaVideoId:v?.id||'',videoAccount:v?.account||''}))}}/>:null;
  const pixelPanel=campaignLookupAccount && advancedSettings.destinationType==='website'?<ScopedPicker key={'pixel'+campaignLookupAccount} kind="pixels" account={campaignLookupAccount} label="Pixel từ TKQC" onSelect={v=>{markEdited();setAdvancedSettings(s=>({...s,pixelOrDatasetId:v?.id||''}))}} selected={advancedSettings.pixelOrDatasetId?{kind:'pixels',account:campaignLookupAccount,page:'',text:'',id:advancedSettings.pixelOrDatasetId,name:'Pixel '+advancedSettings.pixelOrDatasetId}:undefined}/>:null;
  const audiencePanel=accounts.length>0?<div className="space-y-2">{accounts.map(id=>
    <ScopedPicker key={id} kind="audiences" account={id} label={'Đối tượng · '+accountLabel(id)}
      selected={audienceSelections.find(x=>x.account===id)} onSelect={item=>selectResource(id,true,item)}/>)}
    {audienceSelections.length>0&&!allScoped&&<p role="alert">Còn tài khoản chưa chọn đối tượng.</p>}
  </div>:null;
  const messagePanel=messenger && pageMetaId?<div className="space-y-2" key={pageMetaId}>
    <ScopedPicker kind="flows" page={pageMetaId} label={'Luồng chào · '+((livePages??fanpages).find(x=>x.metaId===pageMetaId)?.name||pageMetaId)}
      selected={activeResources.find(x=>x.kind==='flows')} onSelect={item=>selectResource('',false,item)}/>
    {accounts.map(id=><ScopedPicker key={id} kind="greetings" account={id} page={pageMetaId}
      label={'Lời chào từ quảng cáo cũ · '+accountLabel(id)}
      selected={activeResources.find(x=>x.kind==='greetings'&&x.account===id)} onSelect={item=>selectResource(id,false,item)}/>)}
    <GreetingEditor page={pageMetaId} source={String(messages.find(x=>x.code===messagePresetCode)?.configJson?.greeting||activeResources.find(x=>x.kind==='greetings')?.text||'')} onSave={p=>{markEdited();setPresetsList(old=>[p,...old]);setResources(old=>old.filter(x=>x.kind==='audiences'));setMessagePresetCode(p.code)}}/>
    <p className="text-xs text-slate-500">Chỉ chọn một nguồn. Luồng đối tác được xác minh lại trên Trang khi chuẩn bị quảng cáo. Một số mẫu trong Ads Manager có thể không được Meta trả về.</p>
  </div>:null;
  const advancedIssues = getAdvancedDraftIssues(advancedSettings, flowType, objective);
  const stepChecks: PreflightCheckItem[] = preflightChecks.filter(c=>!allScoped||c.id!=='target_missing');
  if(audienceSelections.length&&!allScoped)stepChecks.push({id:'missing_scope',field:'targetPresetCodes',level:'error',title:'Thiếu đối tượng',detail:'Chọn đối tượng cho từng tài khoản hoặc dùng mẫu chung.'});
  if(flowType!=='flow2_post_id' && selectedCreative?.product && productCode && selectedCreative.product.code!==productCode)
    stepChecks.push({id:'productMismatch',field:'creativeId',level:'error',title:'Video khác sản phẩm',detail:'Chọn lại sản phẩm hoặc video trước khi sử dụng.'});
  if(flowType==='flow2_post_id' && pageMetaId && effectiveObjectStoryId.includes('_') && effectiveObjectStoryId.split('_')[0]!==pageMetaId)
    stepChecks.push({id:'pageMismatch',field:'effectiveObjectStoryId',level:'error',title:'Bài viết khác Trang',detail:'Kiểm tra lại Page và Post ID.'});
  if(objective==='OUTCOME_SALES'&&advancedSettings.destinationType==='website'){
    for(const i of salesErrors(advancedSettings))if(!advancedIssues.some(x=>x.field===i.field))stepChecks.push({field:i.field,id:'web-'+i.field,level:'error',title:'Doanh số website',detail:i.message});
    if(flowType!=='flow2_post_id'&&ctaType==='SEND_MESSAGE')stepChecks.push({field:'ctaType',id:'web-cta',level:'error',title:'Nút cho website',detail:'Chọn Mua ngay hoặc Tìm hiểu thêm.'});
  }
  const reviewChecks=[...stepChecks];
  for (const issue of advancedIssues) {
    if (!stepChecks.some(c=>c.field===issue.field && c.level==='error'))
      stepChecks.push({field:issue.field,id:'setting-'+issue.field,level:'error',title:'Cần sửa',detail:issue.message});
  }
  const completeSteps = loading || !preflightChecks.length ? [] : [
    multiAccountIds.length && productCode,
    objective && advancedSettings.campaignMode && advancedSettings.budgetLevel,
    (selectedTargetCodes.length||allScoped) && advancedSettings.destinationType && (!pageAtGroup || pageMetaId) && (advancedSettings.budgetLevel==='campaign'|| (lifetimeGroup?Number(advancedSettings.groupTotal)>0:dailyBudget>0)),
    pageMetaId && (flowType==='flow2_post_id'?effectiveObjectStoryId:videoActive||effectiveCreativeId),
    multiAccountIds.length && (selectedTargetCodes.length||allScoped),
    false
  ].flatMap((ok,index)=>ok?[index]:[]);
  const estimate = estimateDraftBudget(multiAccountIds, liveAccounts ?? adAccounts, advancedSettings, dailyBudget);
  const primaryTargetCode = selectedTargetCodes[0] || "TGT_BROAD";


  const generatedCampaignName = advancedSettings.campaignMode==="existing" ? "ID " + advancedSettings.campaignId : advancedSettings.campaignName.trim() || generatedName(productCode,objective,advancedSettings.destinationType,advancedSettings.conversionEvent,dateCompact,primaryTargetCode);
  const generatedAdsetName = advancedSettings.adsetName.trim() || (advancedSettings.budgetLevel === "campaign"
    ? `${productCode}_${primaryTargetCode}_CBO_PAUSED`
    : lifetimeGroup ? `${productCode}_${primaryTargetCode}_${advancedSettings.groupTotal}_TOTAL_PAUSED`
    : `${productCode}_${primaryTargetCode}_${Math.round(
    dailyBudget / 1000
  )}K_PAUSED`);
  const postCreativeId = postsList.find((p) => p.effectiveObjectStoryId === effectiveObjectStoryId)?.creativeId;
  const nameCreative = flowType === "flow2_post_id"
    ? creativesList.find((c) => c.id === postCreativeId)
    : eligibleCreative;
  const generatedAdName = advancedSettings.adName.trim() || (videoActive?productCode+'_Video_'+advancedSettings.metaVideoId:flowType==='flow2_post_id'?productCode+'_Post_'+effectiveObjectStoryId:'') || (nameCreative
    ? mediaAdName(productCode, nameCreative.creativeCode, nameCreative.mediaType, nameCreative.fileName) ?? "Chưa xác định được tên quảng cáo từ file Drive"
    : "Chọn media có tên file Drive để tạo tên quảng cáo");

  const buildPayload = useCallback(() => {
    const prod = productsList.find((p) => p.code === productCode);
    return {
      flowType,
      productId: prod?.id,
      productCode,
      objective,
      editorStep: selectedStep, editorMode:quick?"quick":"advanced",
      accountSelectionVersion: 1,
      adAccountMetaId,
      adAccountIds: multiAccountIds,
      pageMetaId,
      creativeId: effectiveCreativeId ? Number(effectiveCreativeId) : undefined,
      effectiveObjectStoryId: flowType === "flow2_post_id" ? effectiveObjectStoryId : "",
      targetPresetCodes: selectedTargetCodes,
      messagePresetCode,
      metaResources:activeResources,
      copyVersion: flowType === "flow2_post_id" ? "" : copyVersion,
      primaryText: flowType === "flow2_post_id" ? "" : primaryText,
      headline: flowType === "flow2_post_id" ? "" : headline,
      ctaType,
      dailyBudget,
      endTime:advancedSettings.endTime,
      groupPeriod:advancedSettings.groupPeriod, groupTotal:advancedSettings.groupTotal,
      budgetLevel: advancedSettings.budgetLevel,
      budgetType: advancedSettings.budgetType,
      budgetAmount: advancedSettings.budgetAmount,
      advancedSettings,
      // Retain inactive form inputs in saved drafts without sending them as the active source.
      inactiveSourceInputs: flowType === "flow2_post_id"
        ? {creativeId, copyVersion, primaryText, headline}
        : {effectiveObjectStoryId, ...(!effectiveCreativeId && creativeId ? {unverifiedCreativeId: creativeId} : {})},
      generatedCampaignName,
      generatedAdsetName,
      generatedAdName,
    };
  }, [
    productsList,
    productCode,
    selectedStep, quick,
    flowType,
    objective,
    multiAccountIds,
    adAccountMetaId,
    pageMetaId,
    effectiveCreativeId,
    creativeId,
    effectiveObjectStoryId,
    selectedTargetCodes,
    messagePresetCode, activeResources,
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

  const autosave = useLauncherAutosave({...buildPayload(),board}, editSignal, recoveryState === 'loading' || recoveryState === 'prompt', revision => {
    if (revision === editRevision.current) { setDraftDirty(false); setSaveState('saved'); setRecoveryDirty(false); try { sessionStorage.removeItem(LAUNCHER_RECOVERY_KEY); } catch { /* The server copy was saved even if local storage is unavailable. */ } }
  });

  // A second, temporary tab-local recovery copy is kept separately.
  recoveryPayload.current = {...buildPayload(),board};
  recoveryDirtyRef.current = recoveryDirty;
  useEffect(() => {
    if (recoveryState !== "ready" || !recoveryDirty) return;
    const save = () => {
      try {
        const payload = recoveryPayload.current;
        if (!payload) return;
        sessionStorage.setItem(LAUNCHER_RECOVERY_KEY, JSON.stringify({version: 1, savedAt: new Date().toISOString(), flowType: payload.flowType, payload}));
      } catch { setRecoveryState("unavailable"); }
    };
    const timer = window.setTimeout(save, 600);
    const onPageHide = () => { if (recoveryDirtyRef.current) save(); };
    window.addEventListener("pagehide", onPageHide);
    return () => { window.clearTimeout(timer); window.removeEventListener("pagehide", onPageHide); };
  }, [recoveryState, recoveryDirty, buildPayload,board]);

  const applyDraft = (flow: unknown, payload: unknown) => {
    const p = restoreLauncherDraft(flow, payload);
    const saved=(payload as {board?:Entry[]})?.board;
    if(Array.isArray(saved))setBoard(saved.filter(x=>x?.p?.advancedSettings&&Array.isArray(x.p.adAccountIds)&&x.p.adAccountIds.length===1&&Array.isArray(x.p.metaResources)&&typeof x.p.primaryText==='string'));
    const value = payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as Record<string, unknown>).editorStep : undefined;
    const step=typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 6 ? value : 0;
    const fast=!!payload && typeof payload==='object' && (payload as Record<string,unknown>).editorMode==='quick';
    setQuick(fast);
    setTemplateLabel('Bản đã lưu');
    setSelectedStep(fast?quickIndex(step):step);setVisitedSteps([0,step]);
    setFlowType(p.flowType);setProductCode(p.productCode);setObjective(p.objective);
    setMultiAccountIds(restoreSelectedAccountIds(payload));setPageMetaId(p.pageMetaId);
    setCreativeId(p.creativeId);setEffectiveObjectStoryId(p.effectiveObjectStoryId);
    setResources(scopedResources((payload as {metaResources?:unknown}|null)?.metaResources,restoreSelectedAccountIds(payload),p.pageMetaId,true));
    setSelectedTargetCodes(p.targetPresetCodes);setMessagePresetCode(p.messagePresetCode);
    setCopyVersion(p.copyVersion);setPrimaryText(p.primaryText);setHeadline(p.headline);
    setCtaType(p.ctaType);setDailyBudget(p.dailyBudget);setAdvancedSettings(p.advancedSettings);
    setTranslatedError(null);setLaunchSteps([]);setMainTab("builder");
  };

  const fixField = (field:string) => {
    const fields:Record<string,string> = {adAccountMetaId:'draft-account', productCode:'draft-product', campaignId:'draft-campaign-id', budgetAmount:'ad-setting-budgetAmount', dailyBudget:'draft-budget', targetPresetCodes:'draft-targets',destinationType:'draft-destination',optimization:'draft-optimization',messagingChannel:'draft-messaging-channel',otherDestination:'draft-other-destination', budgetLevel:'ad-setting-budgetLevel',endTime:'ad-setting-endTime',pageMetaId:'draft-page',creativeId:'draft-video',effectiveObjectStoryId:'draft-post',ctaType:'draft-cta'};
    const target=fields[field] || `ad-setting-${field}`;
    if(quick){
      const step=['adAccountMetaId','productCode'].includes(field)?0:
       ['campaignId','spendingLimit','budgetLevel','budgetAmount','budgetType'].includes(field)?1:
       ['creativeId','effectiveObjectStoryId','ctaType','instagramId'].includes(field)||(field==='pageMetaId'&&!pageAtGroup)?3:2;
      setQuick(false);navigateStep(step,target);return;
    }
    const section=document.getElementById(target)?.closest('section[id^="launcher-section-"]');
    const index=launcherSteps.findIndex(step=>step.target===section?.id);
    if(index>=0) navigateStep(index,target); else if(document.getElementById(target)) goToLauncherTarget(target);
    else setBanner('Không tìm thấy trường trong cấu hình hiện tại. Hãy kiểm tra lựa chọn liên quan.');
  };

  // Only fields consumed by server preflight should trigger a new request.
  // Free-text copy and planning-only settings are not checked by that endpoint.
  const preflightPayload = useMemo(() => ({
    flowType, objective, dailyBudget, productCode, pageMetaId, ctaType, groupPeriod:advancedSettings.groupPeriod, groupTotal:advancedSettings.groupTotal, endTime:advancedSettings.endTime, budgetLevel: advancedSettings.budgetLevel, budgetType: advancedSettings.budgetType, budgetAmount: advancedSettings.budgetAmount,
    adAccountMetaId,
    adAccountIds: multiAccountIds,
    creativeId: effectiveCreativeId ? Number(effectiveCreativeId) : undefined,
    metaVideoId:videoActive?advancedSettings.metaVideoId:'', effectiveObjectStoryId: flowType === "flow2_post_id" ? effectiveObjectStoryId : "", targetPresetCodes: selectedTargetCodes,
  }), [videoActive,advancedSettings.metaVideoId,flowType,objective,dailyBudget,productCode,pageMetaId,ctaType,advancedSettings.groupPeriod,advancedSettings.groupTotal,advancedSettings.endTime,advancedSettings.budgetLevel,advancedSettings.budgetType,advancedSettings.budgetAmount,multiAccountIds,adAccountMetaId,effectiveCreativeId,effectiveObjectStoryId,selectedTargetCodes]);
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
    if (savingDraft.current) return;
    savingDraft.current = true;
    const revision = editRevision.current;
    const payload = {...buildPayload(),board};
    setSaveState('saving'); setBanner(null);
    try {
      const res = await fetch("/api/launcher", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"save_draft",...payload})});
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể lưu bản nháp.");
      if (editRevision.current === revision) { setDraftDirty(false); setSaveState('saved'); }
      else setSaveState('idle');
      setBanner(json.message || "Đã lưu bản nháp.");
      await loadAll();
    } catch (error) { setSaveState('error'); setBanner((error instanceof Error ? error.message : "Không thể lưu bản nháp.") + ' Nếu mất kết nối, hãy kiểm tra lịch sử trước khi lưu lại.'); }
    finally { savingDraft.current = false; }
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
      body: JSON.stringify({...newPreset,pageMetaId:presetPage}),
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

  function switchEditor(fast:boolean,step:number){
    if(copySaving)return;
    if(!quick && selectedStep===4 && step!==4 && document.querySelector('#launcher-section-5 fieldset') && !window.confirm('Rời phần nhân bản có thể bỏ các bản sao tạm chưa lưu. Tiếp tục?'))return;
    if(fast && !quick && advancedSettings.campaignMode==='existing'){
      setBanner("Chiến dịch có sẵn cần dùng Tùy chỉnh. Chọn Tạo mới trước khi chuyển sang Tạo nhanh.");return;
    }
    setQuick(fast);
    setSelectedStep(step);
    setVisitedSteps(old=>old.includes(step)?old:[...old,step]);
    window.scrollTo(0,0);
  }
  const templates=presetsList.filter(p=>p.presetType==='campaign');
  function applyTemplate(key:string,fromProduct=false){
    if(!key)return;
    const saved=templates.find(p=>p.code===key);
    if(!saved && key!=='web' && key!=='message')return;
    if(!fromProduct && !window.confirm('Áp dụng mẫu sẽ thay cấu hình, đối tượng và ngân sách. Giữ tài khoản, Trang và nội dung?'))return;
    const website=key==='web';
    const t=campaignTemplate(saved?.configJson??{
      objective:website?'OUTCOME_SALES':'OUTCOME_ENGAGEMENT',advancedSettings:quickDefaults(website),
      ctaType:website?'SHOP_NOW':'SEND_MESSAGE',dailyBudget
    });
    setAdvancedSettings({...t.advancedSettings,metaVideoId:advancedSettings.metaVideoId,videoAccount:advancedSettings.videoAccount});setObjective(t.objective);setCtaType(t.ctaType);
    setResources([]);setSelectedTargetCodes(t.targetPresetCodes);setMessagePresetCode(t.messagePresetCode);
    setDailyBudget(t.dailyBudget);setTemplateLabel(saved?.name??(website?'Mông Cổ · Website':'Mông Cổ · Messenger'));markEdited();
  }
  function selectProduct(product:string){
    if(product===productCode)return;
    let preferred='';
    try{preferred=localStorage.getItem('launcher:default:'+product)||'';}catch{}
    if(quick && product && preferred && templates.some(t=>t.code===preferred&&t.configJson?.productCode===product)
      && window.confirm("Dùng mẫu mặc định của sản phẩm này? Cấu hình và ngân sách hiện tại sẽ thay đổi."))applyTemplate(preferred,true);
    if(product && selectedCreative?.product && selectedCreative.product.code!==product)setCreativeId("");
    setAdvancedSettings(s=>({...s,metaVideoId:'',videoAccount:''}));setProductCode(product);markEdited();
  }
  async function saveTemplate(name:string){
    if(!productCode||!name || !window.confirm("Lưu mẫu dùng chung cho sản phẩm "+productCode+"? Người có quyền xem mẫu sẽ thấy cấu hình này."))return false;
    try {
      const res=await fetch('/api/presets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        name,code:'CAMP_'+crypto.randomUUID(),presetType:'campaign',configJson:campaignTemplate(buildPayload())
      })});
      if(!res.ok)throw new Error();
      await loadAll();setBanner('Đã lưu mẫu '+name);return true;
    }catch{setBanner("Không lưu được mẫu. Hãy kiểm tra quyền và thử lại.");return false;}
  }
  return (
    <div className="launcher-workspace space-y-3 px-2 pb-3 sm:px-4 xl:px-6 [overflow-wrap:anywhere] [&_[id]]:scroll-mt-44 sm:[&_[id]]:scroll-mt-36 lg:[&_[id]]:scroll-mt-20 [&_:focus]:scroll-mb-32">
      <header className="sticky top-14 lg:top-0 z-20 -mx-2 flex min-h-14 flex-col justify-between gap-1 border-b bg-white px-2 py-2 sm:-mx-4 sm:flex-row sm:items-center sm:px-4 xl:-mx-6 xl:px-6">
        <div className="flex items-center gap-3">
          <Link href="/ad-accounts/evaluation" onClick={e=>{if ((draftDirty || saveState==="saving") && !window.confirm("Bản soạn chưa lưu xong. Vẫn rời trang?")) e.preventDefault();}} className="text-sm font-medium text-blue-700 hover:underline">← Quảng cáo</Link>
          <h1 className="border-l pl-3 text-base font-bold text-slate-900">Tạo quảng cáo</h1>
        </div>
        <div className="inline-flex justify-center rounded-lg bg-slate-200/70 p-1 [&>button]:max-sm:flex-1 [&>button]:max-sm:px-1">
          <button
            disabled={copySaving}
            onClick={() => setMainTab("builder")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              mainTab === "builder"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Trình tạo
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
            Mẫu ({presetsList.length})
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
            Nháp & lịch sử ({draftsList.length})
          </button>
        </div>
      </header>

      <details className="rounded-xl border bg-white px-4 py-2 text-sm space-y-2">
        <summary className="cursor-pointer text-slate-600"><Lock className="inline h-4 w-4" /> Lưu nháp trên web · Gửi Meta sau xác nhận <span className="sm:float-right max-sm:block">Dữ liệu đã lưu trên web</span></summary>
        <p>Đang dùng {productsList.length} sản phẩm · {creativesList.length} media · {adAccounts.length} tài khoản · {fanpages.length} Fanpage · {postsList.length} bài viết · {presetsList.length} mẫu đã lưu. Đây là số lượng đã lưu, không bao gồm danh sách Meta vừa tải; dữ liệu có thể chưa mới.</p>
        <button type="button" disabled={loading} onClick={() => { setLoading(true); void loadAll(); }} className="rounded-lg border p-2 disabled:opacity-50" aria-label="Làm mới dữ liệu đã lưu" title="Làm mới dữ liệu đã lưu"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}/></button>
        <p className="text-xs text-slate-500">Làm mới chỉ đọc dữ liệu ứng dụng; không đồng bộ hay tạo quảng cáo trên Meta.</p>
      </details>
      <FeedbackBanner
        message={banner}
        variant="info"
        onClose={() => setBanner(null)}
      />

      {recoveryState === "prompt" && recovery && <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-2">
        <p>Có bản khôi phục tạm trong tab này ({new Date(recovery.savedAt).toLocaleString('vi-VN')}). Đây không phải bản nháp đã lưu trên máy chủ. Khôi phục sẽ thay thế biểu mẫu hiện tại.</p>
        <div className="flex flex-wrap gap-2"><button type="button" className="rounded border bg-white px-3 py-2" onClick={() => { if (!window.confirm('Thay biểu mẫu hiện tại bằng bản khôi phục tạm?')) return; applyDraft(recovery.flowType, recovery.payload); setRecovery(null); markEdited(); setRecoveryState('ready'); }}>Khôi phục</button>
        <button type="button" className="rounded border bg-white px-3 py-2" onClick={() => { try { sessionStorage.removeItem(LAUNCHER_RECOVERY_KEY); setRecovery(null); setRecoveryState('ready'); } catch { setRecoveryState('unavailable'); } }}>Bỏ bản khôi phục</button></div>
      </div>}
      {autosave.state === 'choose' && autosave.remote && <div role="status" className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-sm space-y-2">
        <p>Có bản đang soạn ({new Date(autosave.remote.updated_at).toLocaleString('vi-VN')}). Chọn bản để bật tự lưu.</p>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={recoveryState==='prompt'} className="rounded border bg-white px-3 py-2 disabled:opacity-50" onClick={()=>{if(!window.confirm('Thay biểu mẫu hiện tại bằng bản tự lưu?'))return;const payload=autosave.restore();if(payload){applyDraft(payload.flowType,payload);setRecoveryDirty(false);try {sessionStorage.removeItem(LAUNCHER_RECOVERY_KEY);}catch{setRecoveryState('unavailable');}setDraftDirty(false);setSaveState('saved');}}}>Tiếp tục bản đang soạn</button>
        <button type="button" disabled={recoveryState==='prompt'} className="rounded border bg-white px-3 py-2 disabled:opacity-50" onClick={()=>{if(!window.confirm('Giữ biểu mẫu hiện tại và cập nhật bản tự lưu?'))return;autosave.keep();markEdited();}}>Dùng biểu mẫu hiện tại</button></div>
        {recoveryState==='prompt'&&<p>Hãy xử lý bản khôi phục trong tab trước.</p>}
      </div>}
      {(autosave.state==='conflict'||autosave.state==='unknown'||autosave.state==='unavailable') && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"><p>{autosave.state==='conflict'?'Bản tự lưu đã thay đổi ở tab khác. Tạm dừng lưu để tránh ghi đè.':autosave.state==='unknown'?'Chưa rõ máy chủ đã lưu hay chưa. Không tự gửi lại.':'Không thể tải hoặc lưu bản tự động trên máy chủ.'}</p><button type="button" className="mt-2 rounded border bg-white px-3 py-2" onClick={()=>void autosave.load()}>Đối chiếu bản máy chủ</button><p className="mt-1 text-xs">Bạn vẫn có thể dùng Lưu nháp thủ công; bản khôi phục trong tab chỉ là dự phòng.</p></div>}
      {recoveryState === "unavailable" && <p role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Không thể lưu bản khôi phục trong tab. Hãy dùng nút Lưu nháp; kiểm tra quyền lưu trữ của trình duyệt.</p>}
      {mainTab === "builder" && (
        <LaunchBoard base={buildPayload()} rows={board} update={rows=>{setBoard(rows);markEdited()}} label={accountLabel} media={creativesList}
         save={handleSaveDraft} locked={copySaving||loading||saveState==='saving'||autosave.state==='choose'||recoveryState==='prompt'}
         state={saveState==='saving'?'Đang lưu…':draftDirty?'Đang soạn':saveState==='saved'?'Đã lưu':''}
         open={(p,step)=>{if(p)applyDraft(p.flowType,{...p,editorMode:'advanced',editorStep:step});else setSelectedStep(0)}}>
        <div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="quick-switch" aria-label="Chế độ tạo">
            <button disabled={copySaving} aria-pressed={quick} onClick={()=>switchEditor(true,quickIndex(selectedStep))}>Tạo nhanh</button>
            <button aria-pressed={!quick} onClick={()=>switchEditor(false,selectedStep)}>Tùy chỉnh</button>
          </div>
          <PersonalTemplates payload={buildPayload()} disabled={loading||copySaving||saveState==='saving'||recoveryState==='prompt'||autosave.state==='choose'} apply={(c,name)=>{
            if(c.templateScope&&c.templateScope!=='all'){
              const current=buildPayload();
              if(c.productCode!==current.productCode||c.adAccountIds.join(',')!==accounts.join(',')){window.alert('Chọn cùng tài khoản và sản phẩm trước khi dùng mẫu từng cấp.');return}
              const level=c.templateScope as Level;
              const source={...current,...c,flowType:current.flowType,creativeId:current.creativeId,advancedSettings:{...c.advancedSettings,metaVideoId:current.advancedSettings.metaVideoId,videoAccount:current.advancedSettings.videoAccount},metaResources:[...c.metaResources.filter(x=>x.kind!=='videos'),...current.metaResources.filter(x=>x.kind==='videos')]};
              const next=changeScope([{campaign:'current',group:'current',item:'current',p:current}],level,'current',source)[0].p;
              applyDraft(next.flowType,next);
            }else applyDraft(c.flowType,c);
            setTemplateLabel(name);markEdited();setBanner('Đã dùng '+name+'. Kiểm tra lại tài khoản, lịch và nội dung trước khi tạo.');window.scrollTo(0,0);
          }}/>
          {quick&&<nav className="quick-steps" aria-label="Tạo nhanh">{quickSteps.map((step,i)=><button key={step.index} aria-current={step.index===selectedStep?'step':undefined} onClick={()=>switchEditor(true,step.index)}>{i+1}. {step.label}</button>)}</nav>}
        </div>
        {!quick&&<div className="mb-4 min-[1200px]:hidden"><details ref={mobileSteps} className="rounded-xl border bg-white p-4"><summary className="cursor-pointer font-semibold">Bước {selectedStep+1}/6 · {launcherSteps[selectedStep].label}</summary><div className="mt-3"><LauncherNavigation checks={stepChecks} pageAtGroup={pageAtGroup} selected={selectedStep} onSelect={navigateStep} visited={visitedSteps} complete={completeSteps}/></div></details></div>}
        <div className={selectedStep===5?(quick?"mx-auto max-w-5xl":"grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[220px_minmax(0,1fr)]"):quick?"quick-layout":`grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[220px_minmax(0,1fr)] ${summaryOpen ? "2xl:grid-cols-[220px_minmax(0,1fr)_300px]" : "2xl:grid-cols-[220px_minmax(0,1fr)_auto]"}`}>
        {!quick&&<aside className="hidden rounded-xl border bg-white p-4 min-[1200px]:sticky min-[1200px]:top-18 min-[1200px]:block min-[1200px]:max-h-[calc(100dvh-10rem)] min-[1200px]:overflow-y-auto"><LauncherNavigation checks={stepChecks} pageAtGroup={pageAtGroup} selected={selectedStep} onSelect={navigateStep} visited={visitedSteps} complete={completeSteps}/></aside>}
        <div className="min-w-0 space-y-4">
        <div>
        <LauncherFormSection activeStep={selectedStep} quick={quick?{templates,apply:applyTemplate,save:saveTemplate,edit:step=>switchEditor(false,step),targets:codes=>{setResources(old=>old.filter(x=>x.kind!=="audiences"));setSelectedTargetCodes(codes);markEdited();}}:undefined} onFixField={fixField} names={{campaign:generatedCampaignName,group:generatedAdsetName,ad:generatedAdName}}
          videoPanel={videoPanel} pixelPanel={pixelPanel} audiencePanel={audiencePanel} messagePanel={messagePanel}
          metaPostsPanel={/^\d{1,30}$/.test(pageMetaId)?<MetaPostPicker key={pageMetaId} pageId={pageMetaId} onChoose={value=>{markEdited();setEffectiveObjectStoryId(value);}}/>:<p className="text-xs text-slate-500">Chọn Fanpage để xem bài viết Meta đã lưu.</p>}
          advancedSettings={advancedSettings}
          onChangeAdvancedSettings={value=>{markEdited();
            if(value.destinationType!==advancedSettings.destinationType&&value.destinationType==='website'&&objective==='OUTCOME_SALES'){
              setCtaType('SHOP_NOW');setAdvancedSettings({...value,conversionEvent:value.conversionEvent||'Purchase',optimization:'Lượt chuyển đổi'});return;
            }
            setAdvancedSettings(value);}}
          copiesPanel={<AdDraftCopies getSource={buildPayload} creatives={creativesList} posts={postsList} onSaved={loadAll} onBusyChange={setCopySaving}/>}
          campaignMode={advancedSettings.campaignMode}
          campaignId={advancedSettings.campaignId}
          onChangeCampaignMode={value=>{markEdited();setAdvancedSettings(prev=>({...prev,campaignMode:value,campaignAccountId:''}));}}
          onChangeCampaignId={value=>{markEdited();setAdvancedSettings(prev=>({...prev,campaignId:value,campaignAccountId:''}));}}
          campaignLookupPanel={<>
            {/^\d{1,30}$/.test(campaignLookupAccount) && <CampaignPicker key={campaignLookupAccount} accountId={campaignLookupAccount} onChoose={id=>{markEdited();setAdvancedSettings(prev=>({...prev,campaignMode:"existing",campaignId:id,campaignAccountId:campaignLookupAccount}));setBanner(`Đã chọn chiến dịch ${id} cho bản nháp. Cần xác minh lại tài khoản và mục tiêu trước khi tạo quảng cáo.`);}}/>}
            {multiAccountIds.length > 1 && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Chọn một tài khoản để tra cứu chiến dịch. Không áp dụng một ID chiến dịch cho nhiều tài khoản.</p>}
            {advancedSettings.campaignId && <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">{advancedSettings.campaignAccountId && advancedSettings.campaignAccountId===campaignLookupAccount ? `ID chiến dịch đã được chọn từ danh sách của tài khoản ${campaignLookupAccount}; vẫn cần xác minh lại trước khi tạo.` : 'ID chiến dịch nhập tay hoặc thuộc tài khoản khác/chưa xác định. Hãy chọn lại đúng tài khoản và kiểm tra chiến dịch trước khi sử dụng.'}</p>}
          </>}
          sourcesPanel={<LiveMetaSources onAccounts={(items)=>setLiveAccounts(items)} onPages={(items,restored)=>{setLivePages(items);if(!restored){if(pageMetaId || effectiveObjectStoryId)markEdited();setPageMetaId("");setEffectiveObjectStoryId("");setMessagePresetCode("");setResources(old=>old.filter(x=>x.kind==="audiences"));}}}/>}
          flowType={flowType}
            onChangeFlowType={(f) => {
              markEdited();
              setFlowType(f);if(f==='flow1_drive')setAdvancedSettings(s=>({...s,metaVideoId:'',videoAccount:''}));
              setTranslatedError(null);
              setLaunchSteps([]);
            }}
            productsList={productsList}
            productCode={productCode}
            onChangeProductCode={selectProduct}
            objective={objective}
            onChangeObjective={value=>{markEdited();setObjective(value);}}
            dailyBudget={dailyBudget}
            onChangeDailyBudget={value=>{markEdited();setDailyBudget(value);}}
            adAccounts={liveAccounts ?? adAccounts}
            adAccountMetaId={adAccountMetaId}
            onChangeAdAccountMetaId={id=>{if(id)markEdited();if(id)setMultiAccountIds(prev=>uniqueAccounts([...prev,id]));}}
            multiAccountIds={multiAccountIds}
            onToggleMultiAccount={(metaId) => {markEdited();
              setAdvancedSettings(s=>({...s,videoAccount:'',metaVideoId:'',pixelOrDatasetId:''}));setResources(old=>old.filter(x=>x.account!==metaId.replace(/^act_/,'')));
              setMultiAccountIds((prev) =>
                prev.some(x => x.replace(/^act_/, '') === metaId.replace(/^act_/, ''))
                  ? prev.filter(x => x.replace(/^act_/, '') !== metaId.replace(/^act_/, ''))
                  : uniqueAccounts([...prev, metaId])
              )
            }}
            fanpages={livePages ?? fanpages}
            pageMetaId={pageMetaId}
            onChangePageMetaId={id=>{markEdited();
              if (id !== pageMetaId) {setEffectiveObjectStoryId("");setMessagePresetCode("");setResources(old=>old.filter(x=>x.kind==="audiences"));}
              setPageMetaId(id);
            }}
            ctaType={ctaType}
            onChangeCtaType={value=>{markEdited();setCtaType(value);}}
            postsList={postsList}
            effectiveObjectStoryId={effectiveObjectStoryId}
            onChangeEffectiveObjectStoryId={value=>{markEdited();setEffectiveObjectStoryId(value);}}
            creativesList={creativesList}
            creativeId={creativeId}
            onChangeCreativeId={value=>{markEdited();setCreativeId(value);if(value)setAdvancedSettings(s=>({...s,metaVideoId:'',videoAccount:''}));}}
            copyVersion={copyVersion}
            onChangeCopyVersion={value=>{markEdited();setCopyVersion(value);}}
            headline={headline}
            onChangeHeadline={value=>{markEdited();setHeadline(value);}}
            primaryText={primaryText}
            onChangePrimaryText={value=>{markEdited();setPrimaryText(value);}}
            targetPresets={presetsList.filter((p) => p.presetType === "target")}
            selectedTargetCodes={selectedTargetCodes}
            onToggleTargetPreset={(code) => {markEdited();setResources(old=>old.filter(x=>x.kind!=="audiences"));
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
            messagePresets={messages}
            messagePresetCode={messagePresetCode}
            onChangeMessagePresetCode={value=>{markEdited();setResources(old=>old.filter(x=>x.kind==="audiences"));setMessagePresetCode(value);}}

        />
        </div>
        {!quick && selectedStep === 2 && flowType !== "flow2_post_id" && selectedTargetCodes.length > 1 && <p role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Bản soạn đang giữ nhiều mẫu target từ luồng Post ID. Luồng hiện tại chỉ dùng một mẫu; hãy chọn lại một mẫu trước khi tiếp tục.</p>}
        <div id="review-start" tabIndex={-1} hidden={selectedStep !== 5} className={selectedStep !== 5 ? "hidden" : "space-y-4"}>
        <details open={selectedStep===5} id="ad-review" className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer font-semibold">Xem trước bản nháp</summary><p className="mt-2 text-sm text-slate-500">Kiểm tra thông tin trước khi gửi sang Meta.</p><dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">{[
          ...(videoActive?[['Video Meta',advancedSettings.metaVideoId]]:[]),
          ...(advancedSettings.destinationType==='website'?[['Website',advancedSettings.destinationUrl],['Pixel',advancedSettings.pixelOrDatasetId],['Sự kiện',advancedSettings.conversionEvent],...(advancedSettings.trackingUrl?[['UTM',advancedSettings.trackingUrl]]:[])]:[]),
          ...activeResources.map(x=>[x.kind==='audiences'?'Đối tượng · '+accountLabel(x.account):'Tin nhắn · Trang '+x.page,x.name+' · '+x.id]),
          ['Nguồn',flowType==='flow2_post_id'?'Bài viết':flowType==='flow3_video_id'?'Video Meta':'Video Drive'],['Sản phẩm',productCode],['Mục tiêu',objective],['Thị trường',advancedSettings.locations],['Điểm đến',advancedSettings.destinationType],['Lịch chạy', [advancedSettings.startTime,advancedSettings.endTime,advancedSettings.timeZone].filter(Boolean).join(' · ')],['Tài khoản',accounts.map(id=>accountLabel(id)===id?id:accountLabel(id)+' · '+id).join(', ')],['Trang',(livePages??fanpages).find(x=>x.metaId===pageMetaId)?.name||pageMetaId],[advancedSettings.budgetLevel==='campaign' ? 'Ngân sách chiến dịch dự kiến' : lifetimeGroup?'Ngân sách trọn đời / nhóm (VNĐ)':'Ngân sách ngày / nhóm (VNĐ)',advancedSettings.budgetLevel==='campaign' ? `${advancedSettings.budgetAmount || 'Chưa nhập'} · ${advancedSettings.budgetType || 'chưa chọn loại'}` : lifetimeGroup?advancedSettings.groupTotal:String(dailyBudget)],['CTA tham khảo',ctaType],...(flowType==='flow2_post_id' ? [['Post ID',effectiveObjectStoryId]] : [...(videoActive?[]:[['Video trong kho',eligibleCreative?`${eligibleCreative.creativeCode} · ${eligibleCreative.fileName}`:'Chưa chọn video hợp lệ']]),['Tiêu đề',headline],['Nội dung chính',primaryText]]),...(audienceSelections.length?[]:[['Mẫu đối tượng',selectedTargetCodes.join(', ')||'Không dùng mẫu']]),...((objective==='MESSAGES' || advancedSettings.destinationType==='messaging') && flowType!=='flow2_post_id' &&messagePresetCode? [['Mẫu tin nhắn',messagePresetCode]] : []),['Tên chiến dịch',generatedCampaignName],['Tên nhóm',generatedAdsetName],['Tên quảng cáo',generatedAdName]
        ].map(([label,value])=><div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap break-words">{value||'Chưa thiết lập'}</dd></div>)}</dl></details>
            <div id="launcher-checks" tabIndex={-1} className="scroll-mt-5"><PreflightAndNamingPanel
              generatedCampaignName={generatedCampaignName}
              generatedAdsetName={generatedAdsetName}
              generatedAdName={generatedAdName}
              preflightChecks={reviewChecks}
              canLaunch={canLaunch&&!advancedIssues.length&&!reviewChecks.some(c=>c.level==='error')}
              translatedError={translatedError}
              launching={launching}
              launchSteps={launchSteps}
              onFixField={fixField}
              onSaveDraft={handleSaveDraft}
              onLaunchPaused={handleLaunchPaused}
              advancedChecks={advancedIssues.length>0 && <AdvancedAdSettings settings={advancedSettings} onChange={setAdvancedSettings} flowType={flowType} objective={objective} onFixField={fixField}/>}
            /></div>
        </div>
        </div>
        {selectedStep!==5&&<aside className="summary-aside rounded-xl border bg-white p-4 text-sm min-[1200px]:col-start-2 2xl:col-start-3 2xl:sticky 2xl:top-18 2xl:max-h-[calc(100dvh-10rem)] 2xl:overflow-y-auto">
          {quick && summaryOpen && <div className="mb-3 border-b pb-3 text-sm"><span className="text-xs text-slate-500">Cấu hình ban đầu</span><p className="font-semibold">{templateLabel}</p><p>{advancedSettings.locations||"Chưa chọn địa điểm"} · {advancedSettings.destinationType||"Chưa chọn đích"}</p><p>{advancedSettings.budgetLevel==="campaign"?"CBO":advancedSettings.budgetLevel==="adset"?"ABO":"Chưa chọn cấp"} · {lifetimeGroup||(advancedSettings.budgetLevel==="campaign"&&advancedSettings.budgetType==="lifetime")?"Trọn đời":"Mỗi ngày"}</p></div>}
          <div className="flex items-center justify-between gap-2">{summaryOpen && <h2 className="font-bold">Tóm tắt chiến dịch</h2>}<button type="button" aria-expanded={summaryOpen} aria-controls="launcher-summary" onClick={()=>setSummaryOpen(v=>!v)} className="rounded border px-2 py-1 text-xs">{summaryOpen?'Thu gọn':'Mở tóm tắt'}</button></div>
          {summaryOpen && <div id="launcher-summary">
            {quick&&<div className="mt-3 space-y-2 border-l pl-3 text-xs">
             <button className="block text-left font-semibold text-blue-700" onClick={()=>switchEditor(false,1)}>Chiến dịch · {generatedCampaignName}</button>
             <button className="ml-2 block text-left text-blue-700" onClick={()=>switchEditor(false,2)}>↳ Nhóm · {generatedAdsetName}</button>
             <button className="ml-4 block text-left text-blue-700" onClick={()=>switchEditor(true,3)}>↳ {flowType==='flow2_post_id'?effectiveObjectStoryId||'Chọn bài viết':videoActive?'Video '+advancedSettings.metaVideoId:selectedCreative?.fileName||'Chọn video'}</button>
            </div>}<dl className="mt-3 space-y-2">
            <div className="flex justify-between gap-2"><dt>Tài khoản</dt><dd>{multiAccountIds.length}</dd></div>
            {!quick&&<><div className="flex justify-between gap-2"><dt>Chiến dịch</dt><dd>1 cấu hình gốc</dd></div>
            <div className="flex justify-between gap-2"><dt>Nhóm quảng cáo</dt><dd>1 cấu hình gốc</dd></div>
            <div className="flex justify-between gap-2"><dt>Quảng cáo</dt><dd>1 cấu hình gốc</dd></div></>}
            <div><dt>Ngân sách dự kiến</dt><dd className="mt-1 text-xs text-slate-600">{estimate}</dd></div>
            <div className="flex justify-between gap-2"><dt>Trường cần sửa</dt><dd>{preflightChecks.length ? new Set([...reviewChecks.filter(c=>c.level==='error').map(c=>c.field),...advancedIssues.map(issue=>issue.field)]).size : 'Chưa kiểm tra'}</dd></div>
            <div className="flex justify-between gap-2"><dt>Cảnh báo</dt><dd>{preflightChecks.length ? reviewChecks.filter(c=>c.level==='warning'&&c.field!=='status').length : 'Chưa kiểm tra'}</dd></div>
          </dl><p className="mt-3 text-xs text-slate-500">Chỉ tính cấu hình gốc; chưa tính bản sao hoặc xác minh Meta.</p></div>}
        </aside>}
        </div>
        <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap justify-center gap-2 border-t bg-white p-3 shadow-lg sm:justify-end max-sm:p-1 max-sm:[&>button]:px-1 max-sm:[&>button]:text-xs" aria-label="Thao tác bản nháp">
          <button type="button" disabled={selectedStep===0} onClick={()=>quick?switchEditor(true,selectedStep===5?3:0):navigateStep(selectedStep===5?reviewFrom.current:Math.max(0,selectedStep-1))} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Quay lại</button>
          <span role="status" className="self-center text-xs text-slate-600 sm:mr-auto max-sm:w-full max-sm:text-center">{saveState==='saving'?'Đang lưu nháp thủ công…':autosave.state==='choose'?'Chờ chọn bản khôi phục':autosave.state==='saving'?'Đang tự lưu lên máy chủ…':autosave.state==='saved'&&!draftDirty?'Đã tự lưu lên máy chủ':autosave.state==='conflict'?'Xung đột bản tự lưu':autosave.state==='unknown'?'Chưa rõ kết quả tự lưu':autosave.state==='unavailable'?'Tự lưu không khả dụng':saveState==='error'?'Lưu thủ công lỗi hoặc chưa rõ':saveState==='saved'&&!draftDirty?'Đã lưu thủ công':draftDirty?'Chưa lưu lên máy chủ':'Chưa có thay đổi'}</span>
          <button type="button" onClick={handleSaveDraft} disabled={copySaving || saveState==='saving'} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50">Lưu nháp</button>
          {selectedStep<5 && <button type="button" onClick={()=>quick?switchEditor(true,selectedStep===0?3:5):navigateStep(selectedStep===3&&multiAccountIds.length===1?5:Math.min(5,selectedStep+1))} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{selectedStep===4||((quick||multiAccountIds.length===1)&&selectedStep===3)?"Kiểm tra":"Tiếp tục"}</button>}

          {board.length===0 && selectedStep===5 && <MetaSubmit scheduled={!!(advancedSettings.startTime||advancedSettings.endTime)} clearSchedule={()=>{markEdited();setAdvancedSettings(s=>({...s,startTime:'',endTime:''}))}} key={campaignLookupAccount} account={campaignLookupAccount} payload={buildPayload()}/>}
        </div>
        </div>
        </LaunchBoard>
      )}

      {mainTab === "presets" && (
        <PresetsManagerSection
          presetsList={presetsList}
          pageId={presetPage} pages={livePages??fanpages} onPageChange={setPresetPage}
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
            applyDraft(d.flowType, d.payloadJson);
            markEdited();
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
