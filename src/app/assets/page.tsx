"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { UserRound, LogOut, LogIn } from "lucide-react";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { AssetsHealthSection } from "@/components/assets/AssetsHealthSection";
import { ApiConnectionsForm } from "@/components/assets/ApiConnectionsForm";
import SystemHealthSection from "@/components/system/SystemHealthSection";
import UsagePanel from "@/components/system/Usage";
import UsersSection from "@/components/users/UsersSection";
import type { MetaAssetDTO, SettingsDTO } from "@/types/domain";

export default function AssetsAndConnectionsPage() {
  const [activeTab, setActiveTab] = useState<"connections" | "system" | "account">("account");
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<{id:string;email:string|null;fullName:string;emailConfirmed:boolean;createdAt:string}|null>(null);
  const [fullName, setFullName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [roleName, setRoleName] = useState<string | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [assets, setAssets] = useState<MetaAssetDTO[]>([]);
  const [settings, setSettings] = useState<SettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);
  const [testingService, setTestingService] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [showAssets,show]=useState(false);
  const [users,openUsers]=useState(false);
  const [logs,openLogs]=useState(false);
  const [assetsLoaded,loaded]=useState(false);
  const [retry,Retry]=useState(0);
  useEffect(()=>{
    if(activeTab!=='connections'||settings)return;
    const abort=new AbortController();
    setLoading(true);
    fetch('/api/settings',{signal:abort.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const d=await r.json();if(!abort.signal.aborted)setSettings(d.settings);
    }).catch(()=>{if(!abort.signal.aborted)setBanner({type:'err',text:'Không tải được kết nối.'})})
      .finally(()=>{if(!abort.signal.aborted)setLoading(false)});
    return()=>abort.abort();
  },[activeTab,retry,settings]);
  useEffect(()=>{
    if(activeTab!=='connections'||!showAssets||assetsLoaded)return;
    const abort=new AbortController();
    fetch('/api/assets',{signal:abort.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const d=await r.json();if(!abort.signal.aborted){setAssets(d.assets);loaded(true)}
    }).catch(()=>{if(!abort.signal.aborted){show(false);setBanner({type:'err',text:'Không tải được tài sản.'})}});
    return()=>abort.abort();
  },[activeTab,showAssets,assetsLoaded]);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((identity) => {
        if (!active) return;
        const admin = identity?.role === "admin";
        setIsAdmin(admin);
        setRoleName(identity?.role ?? null);
        setProfile(identity?.profile ?? null);
        setFullName(identity?.profile?.fullName ?? "");
        const tab = new URLSearchParams(window.location.search).get("tab");
        if(admin&&tab==='system')setActiveTab('system');
        if(admin&&tab==='users')openUsers(true);
        if(tab==='connections'||tab==='assets'){setActiveTab('connections');show(tab==='assets')}
      }).catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, []);

  const handleToggleMonitor = async (asset: MetaAssetDTO) => {
    const res = await fetch("/api/assets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: asset.id, isMonitored: !asset.isMonitored }),
    });
    if (res.ok) {
      const json = await res.json();
      setAssets((prev) => prev.map((a) => (a.id === asset.id ? json.asset : a)));
      setBanner({
        type: "ok",
        text: json.asset.isMonitored
          ? `Đã BẬT theo dõi ${asset.name}.`
          : `Đã TẮT theo dõi ${asset.name}.`,
      });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (res.ok) {
        setSettings(json.settings);
        setBanner({
          type: "ok",
          text: "Đã lưu kết nối.",
        });
      } else {
        setBanner({ type: "err", text: json.error || "Lưu thất bại." });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async (
    service: "meta" | "drive" | "sheets" | "telegram" | "ai"
  ) => {
    setTestingService(service);
    setBanner(null);
    try {
      const res = await fetch("/api/settings/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể kiểm tra kết nối.");
      setSettings(current => current ? {...current, connectionStatuses: json.connectionStatuses} : current);
      setBanner({type: json.result?.ok ? "ok" : "err", text: json.result?.message || "Đã kiểm tra kết nối."});
    } catch (error) {
      setBanner({type:"err", text:error instanceof Error ? error.message : "Không thể kiểm tra kết nối."});
    } finally {
      setTestingService(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Cài đặt và kết nối
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Quản lý quyền truy cập, dịch vụ liên kết và dung lượng.
          </p>
        </div>
        <div className="inline-flex flex-wrap rounded-lg bg-slate-200/70 p-1">
          {(['account','connections','system'] as const).filter(k=>isAdmin||k!=='system').map(k=>
            <button key={k} aria-pressed={activeTab===k} onClick={()=>{setActiveTab(k);setBanner(null)}} className={'px-3.5 py-2 rounded-md text-sm font-semibold '+(activeTab===k?'bg-white text-slate-900 shadow-xs':'text-slate-600 hover:text-slate-900')}>
              {{account:'Tài khoản',connections:'Kết nối',system:'Tài nguyên'}[k]}
            </button>)}
        </div>
      </div>

      <FeedbackBanner
        message={banner?.text ?? null}
        variant={banner?.type ?? "ok"}
        onClose={() => setBanner(null)}
      />

      {activeTab === "account" ? (<>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm max-w-2xl">
          <div className="flex items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><UserRound className="h-6 w-6" /></span><div><h2 className="text-lg font-bold text-slate-900">Tài khoản & phiên đăng nhập</h2><p className="mt-1 text-sm text-slate-500">Quản lý phiên truy cập Ads Manager của bạn.</p></div></div>
          <div className="mt-6 rounded-xl bg-slate-50 border border-slate-100 p-4 text-sm"><span className="text-slate-500">Vai trò hiện tại</span><p className="mt-1 font-semibold text-slate-900">{roleName === "admin" ? "Quản trị viên" : roleName === "operator" ? "Nhân viên vận hành" : "Chưa xác định"}</p></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm"><div className="rounded-xl border border-slate-100 bg-slate-50 p-4"><span className="text-slate-500">Email</span><p className="mt-1 break-all font-semibold">{profile?.email ?? "Không có thông tin"}</p><p className="mt-1 text-xs text-slate-500">{profile ? (profile.emailConfirmed ? "Email đã xác minh" : "Email chưa xác minh") : "Đang tải hồ sơ…"}</p></div><div className="rounded-xl border border-slate-100 bg-slate-50 p-4"><span className="text-slate-500">Ngày tạo tài khoản</span><p className="mt-1 font-semibold">{profile?.createdAt && !Number.isNaN(Date.parse(profile.createdAt)) ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(new Date(profile.createdAt)) : "Không có thông tin"}</p></div></div>
          <form className="mt-5 space-y-3" onSubmit={async e => { e.preventDefault(); setProfileBusy(true); setProfileMessage(""); try { const res = await fetch("/api/auth/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({fullName}) }); const result = await res.json(); if (!res.ok) { setProfileMessage(result.error || "Không thể lưu hồ sơ."); return; } setFullName(result.fullName); setProfileMessage("Đã lưu họ tên."); } catch { setProfileMessage("Không thể kết nối. Vui lòng thử lại."); } finally { setProfileBusy(false); } }}><label htmlFor="profile-name" className="block text-sm font-semibold text-slate-700">Họ và tên</label><input id="profile-name" value={fullName} onChange={e=>setFullName(e.target.value)} required maxLength={100} placeholder="Nhập họ và tên" className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm" /><button disabled={profileBusy || !profile} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{profileBusy ? "Đang lưu…" : "Lưu hồ sơ"}</button>{profileMessage && <p role="status" className="text-sm text-slate-700">{profileMessage}</p>}</form>
          {logoutError && <p role="alert" className="mt-4 text-sm text-red-700">{logoutError}</p>}
          <div className="mt-6 flex flex-wrap gap-3"><button disabled={logoutBusy} onClick={async () => { setLogoutBusy(true); setLogoutError(""); try { const res = await fetch("/api/auth/logout", { method: "POST" }); if (!res.ok) throw new Error(); { await import("@/lib/report-device").then(m=>m.clearReports()).catch(()=>{}); window.location.assign("/login"); } } catch { setLogoutError("Không thể đăng xuất. Vui lòng thử lại."); setLogoutBusy(false); } }} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><LogOut className="h-4 w-4" />{logoutBusy ? "Đang đăng xuất…" : "Đăng xuất"}</button><Link href="/login" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><LogIn className="h-4 w-4" />Đăng nhập / đổi tài khoản</Link></div>
        </section>
        {isAdmin&&<details className="max-w-2xl rounded-xl border bg-white p-4" open={users} onToggle={e=>openUsers(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-semibold">Người dùng và phân quyền</summary>{users&&<UsersSection/>}</details>}
      </>) : activeTab === "system" && isAdmin ? (<>
        <UsagePanel/>
        <details className="rounded-xl border bg-white p-4" open={logs} onToggle={e=>openLogs(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-semibold">Thông báo Telegram và nhật ký đồng bộ</summary>{logs&&<SystemHealthSection/>}</details>
      </>) : (<>
        <details className="rounded-xl border bg-white p-4" open={showAssets} onToggle={e=>show(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-semibold">Tài sản Meta đã lưu</summary>
         {showAssets&&(assetsLoaded?<AssetsHealthSection assets={assets} onToggleMonitor={handleToggleMonitor}/>:<p>Đang tải…</p>)}
        </details>
        {loading?<p>Đang tải kết nối…</p>:!settings?<button onClick={()=>Retry(x=>x+1)}>Thử lại</button>:(
          <ApiConnectionsForm
            settings={settings}
            saving={saving}
            testingService={testingService}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onTestService={handleTestConnection}
          />
        )}
      </>)}
    </div>
  );
}
