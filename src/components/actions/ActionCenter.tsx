"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Zap, RefreshCw } from "lucide-react";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { ModalShell } from "@/components/ui/ModalShell";
import {
  ACTION_CATEGORY_META,
  RecommendationCard,
} from "@/components/actions/RecommendationCard";
import type { ActionRecommendationDTO } from "@/types/domain";

export function ActionCenter() {
  const [recs, setRecs] = useState<ActionRecommendationDTO[]>([]);
  const [viewMode, setViewMode] = useState<"open" | "history">("open");
  const [filterCat, setFilterCat] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [dismissTarget, setDismissTarget] =
    useState<ActionRecommendationDTO | null>(null);
  const [dismissNote, setDismissNote] = useState("");
  const [banner, setBanner] = useState<string | null>(null);

  const [pending,setPending]=useState(false);
  const loadActions = useCallback(async () => {
    try {
      const res = await fetch("/api/actions");
      const json = await res.json();
      if(!res.ok)throw Error();
      setRecs(json.recommendations || []);
    } catch {setBanner("Không tải được đề xuất. Hãy tải lại trang.")} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActions();
  }, [loadActions]);

  const handleRunScan = async () => {
    setScanning(true);
    setBanner(null);
    try {
      const res = await fetch("/api/actions", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        setRecs(json.recommendations || []);
        setBanner(json.message);
      } else throw Error();
    } catch {setBanner("Quét thất bại. Hãy thử lại.")} finally {
      setScanning(false);
    }
  };

  const handleDecision = async (
    id: number,
    decision: "resolved" | "dismissed" | "open",
    note = ""
  ) => {
    if(pending||scanning)return;
    setPending(true);
    try{
    const res = await fetch("/api/actions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision, note }),
    });
    const json = await res.json();
    if (res.ok) {
      setRecs((prev) =>
        prev.map((r) => (r.id === id ? json.recommendation : r))
      );
      setDismissTarget(null);
      setDismissNote("");
      setBanner(json.message);
    } else throw Error();
    }catch{setDismissTarget(null);setBanner("Không ghi được quyết định. Hãy thử lại.")}
    finally{setPending(false)}
  };

  const [query,setQuery]=useState("");
  const [product,setProduct]=useState("");
  const [order,setOrder]=useState("default");
  function clear(){setQuery("");setFilterCat("ALL");setProduct("");setOrder("default")}
  const openCount=recs.filter(r=>r.status==="open").length;
  const scope=recs.filter(r=>(r.status==="open")===(viewMode==="open")&&
    (!product||r.productCode===product)&&
    [r.title,r.productCode,r.entityName,r.entityId,r.adAccountMetaId].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const visibleList=scope.filter(r=>filterCat==="ALL"||r.category===filterCat);
  if(order==="latest")visibleList.sort((a,b)=>b.id-a.id);
  if(order==="cost")visibleList.sort((a,b)=>b.wastedSpend-a.wastedSpend);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
       <div><h1 className="text-2xl font-bold">Đề xuất</h1>
       <p className="text-sm text-slate-600">Quét dữ liệu nội bộ theo ngưỡng cũ, chưa áp dụng quy tắc đánh giá media. Không thay đổi quảng cáo trên Meta.</p></div>
       <button className="pulse-primary inline-flex gap-2 items-center" onClick={handleRunScan} disabled={loading||scanning||pending}>
       <RefreshCw size={16} className={scanning?"animate-spin":""}/>{scanning?"Đang quét…":"Quét dữ liệu"}</button>
      </header>
      <FeedbackBanner message={banner} onClose={()=>setBanner(null)}/>
      <section className="pulse-panel space-y-4">
       <div className="pulse-tools">
        <button aria-pressed={viewMode==="open"} onClick={()=>{setViewMode("open");clear()}}>Chờ xử lý · {openCount}</button>
        <button aria-pressed={viewMode==="history"} onClick={()=>{setViewMode("history");clear()}}>Lịch sử · {recs.length-openCount}</button>
       </div>
       <div className="pulse-tools">
        <input type="search" className="grow" placeholder="Tìm tên, ID hoặc tài khoản" aria-label="Tìm đề xuất" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Sản phẩm" value={product} onChange={e=>setProduct(e.target.value)}><option value="">Mọi sản phẩm</option>
        {[...new Set(recs.map(r=>r.productCode).filter(Boolean))].sort().map(p=><option key={p}>{p}</option>)}</select>
        <select aria-label="Sắp xếp" value={order} onChange={e=>setOrder(e.target.value)}>
         <option value="default">Thứ tự hệ thống</option><option value="latest">Mới tạo trước</option><option value="cost">Lãng phí cao trước</option></select>
        <button onClick={clear}>Xóa bộ lọc</button>
       </div>
       <div className="pulse-tools">
       <button aria-pressed={filterCat==="ALL"} onClick={()=>setFilterCat("ALL")}>Tất cả · {scope.length}</button>
       {(["kill","scale","fatigue","leakage"] as const).map(cat=><button key={cat} aria-pressed={filterCat===cat} onClick={()=>setFilterCat(cat)}>
       {ACTION_CATEGORY_META[cat].label} · {scope.filter(r=>r.category===cat).length}</button>)}
       </div>
      </section>
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 bg-white rounded-xl border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : visibleList.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <Zap className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-700">
            Không có thẻ đề xuất nào trong danh mục này.
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {query||product||filterCat!=="ALL"?"Thử xóa bộ lọc.":viewMode==="open"?"Quét dữ liệu để kiểm tra lại.":"Các quyết định đã lưu sẽ xuất hiện ở đây."}
          </p>
        </div>
      ) : (
        <div className="space-y-4" inert={pending||scanning}>
          {visibleList.map((rec) => (
            <RecommendationCard
              key={rec.id}
              rec={rec}
              onResolve={(id) =>
                handleDecision(
                  id,
                  "resolved",
                  "Đã thực hiện thao tác trên Meta Ads Manager"
                )
              }
              onOpenDismiss={setDismissTarget}
              onReopen={(id) => handleDecision(id, "open")}
            />
          ))}
        </div>
      )}

      <ModalShell
        open={Boolean(dismissTarget)}
        onClose={() => setDismissTarget(null)}
        maxWidthClass="max-w-md"
        title="Bỏ qua & Tạm ẩn 24h (Cooldown)"
      >
        {dismissTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
              <strong>{dismissTarget.title}</strong>
              <p className="mt-1 text-slate-500">
                Hệ thống sẽ lưu ảnh chụp chỉ số hiện tại và tạm ẩn cảnh báo này trong 24 giờ để các phiên quét 11h00 / 16h00 / 22h00 không báo lặp lại.
              </p>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ghi chú lý do bỏ qua
              </label>
              <input
                value={dismissNote}
                onChange={(e) => setDismissNote(e.target.value)}
                placeholder="Ví dụ: Đang giữ nhóm chạy đến hết tối để đủ dữ liệu..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDismissTarget(null)}
                className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                onClick={() =>
                  handleDecision(
                    dismissTarget.id,
                    "dismissed",
                    dismissNote || "Chủ động bỏ qua — Tạm ẩn 24h"
                  )
                }
                className="px-4 py-2 rounded-lg font-semibold bg-slate-900 text-white hover:bg-slate-800"
              >
                Xác nhận Tạm ẩn 24h
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
