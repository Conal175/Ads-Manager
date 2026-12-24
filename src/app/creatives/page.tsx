"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { MediaSheetBulk } from "@/components/creatives/MediaSheetBulk";
import type { SelectedSheetChange } from "@/lib/selected-drive-sheet-plan";
import { DriveCreativeGrid } from "@/components/creatives/DriveCreativeGrid";
import { PostIdAndCacheSection } from "@/components/creatives/PostIdAndCacheSection";
import {
  AddDriveCreativeModal,
  DriveVideoPreviewModal,
  PullFanpagePostModal,
  type NewCreativeFormState,
} from "@/components/creatives/CreativeModals";
import type { CreativeDTO, MediaCacheDTO, MetaPostDTO } from "@/types/domain";
import { isAlreadyInCatalog, orderDrivePreview } from "@/lib/drive-preview-order";
import { filterAndSortCreatives } from "@/lib/creative-filters";
import type { DriveSelection } from "@/lib/drive-import-plan";

export default function CreativesHubPage() {
  const [tab, setTab] = useState<"drive" | "cache_posts">("drive");
  const [creativesList, setCreativesList] = useState<CreativeDTO[]>([]);
  const [allPosts, setAllPosts] = useState<MetaPostDTO[]>([]);
  const [allCache, setAllCache] = useState<MediaCacheDTO[]>([]);
  const [productsList, setProductsList] = useState<
    Array<{ id: number; code: string; name: string }>
  >([]);
  const [fanpages, setFanpages] = useState<
    Array<{ metaId: string; name: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [previewingDrive, setPreviewingDrive] = useState(false);
  const [drivePreview, setDrivePreview] = useState<{files: Array<DriveSelection & {status:string}>; warnings:string[]; counts:Record<string, number>} | null>(null);
  const [selectedDriveIds, setSelectedDriveIds] = useState<string[]>([]);
  const [sheetPlan, setSheetPlan] = useState<{hash:string; rows:SelectedSheetChange[]}|null>(null);
  const [planningSheet, setPlanningSheet] = useState(false);
  const [importingDrive, setImportingDrive] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncResults, setSyncResults] = useState<SelectedSheetChange[] | null>(null);
  const [hideExistingDrive, setHideExistingDrive] = useState(false);
  const [folderPicker, setFolderPicker] = useState(false);
  const [folderLoading, setFolderLoading] = useState(false);
  const [productFolders, setProductFolders] = useState<Array<{id:string;name:string}>>([]);
  const [subFolders, setSubFolders] = useState<Array<{id:string;name:string}>>([]);
  const [driveProductFolder, setDriveProductFolder] = useState("");
  const [driveFolder, setDriveFolder] = useState("");
  const [banner, setBanner] = useState<string | null>(null);

  const [filterProduct, setFilterProduct] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [filterSize, setFilterSize] = useState("ALL");
  const [sort, setSort] = useState("newest");

  const [previewCreative, setPreviewCreative] = useState<CreativeDTO | null>(
    null
  );
  const [showPullPostModal, setShowPullPostModal] = useState(false);
  const [showAddCreativeModal, setShowAddCreativeModal] = useState(false);

  const [pullForm, setPullForm] = useState({
    pageMetaId: "109283746501",
    creativeId: "",
    copyVersion: "Bài Page Công Khai",
    ctaType: "SEND_MESSAGE",
  });

  const [newCreative, setNewCreative] = useState<NewCreativeFormState>({
    creativeCode: "",
    productId: "",
    driveFileId: "",
    driveFolderPath: `Kho_Ads/SP01/${new Date().toISOString().slice(0, 7)}`,
    fileName: "",
    fileSizeMb: 45,
    durationSec: 35,
    hookAngle: "",
  });

  const loadData = useCallback(async () => {
    try {
      const [crRes, assetsRes] = await Promise.all([
        fetch("/api/creatives"),
        fetch("/api/assets"),
      ]);
      if (!crRes.ok || !assetsRes.ok) throw new Error("Không tải đủ dữ liệu kho hoặc tài sản đã lưu.");
      const crJson = await crRes.json();
      const assetsJson = await assetsRes.json();
      setCreativesList(crJson.creatives || []);
      setAllPosts(crJson.posts || []);
      setAllCache(crJson.mediaCache || []);
      setProductsList(crJson.products || []);
      const pages = (assetsJson.assets || []).filter(
        (a: { assetType: string }) => a.assetType === "fanpage"
      );
      setFanpages(pages);
      if (pages.length > 0) {
        setPullForm((prev) => ({ ...prev, pageMetaId: pages[0].metaId }));
      }
      if ((crJson.products || []).length > 0) {
        setNewCreative((prev) => ({
          ...prev,
          productId: String(crJson.products[0].id),
        }));
      }
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "Không thể tải dữ liệu kho.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData().catch(() => {});
  }, [loadData]);

  const driveStatusLabel: Record<string, string> = {new:"Mới", existing:"Đã có", unknown_product:"Chưa có sản phẩm", product_conflict:"Khác sản phẩm đã lưu", duplicate_file:"Trùng ID file", ambiguous_product:"Mã sản phẩm không duy nhất", duplicate_code:"Mã media đã có trong kho"};
  const loadFolders = async (productId = "") => {
    setFolderLoading(true); setBanner(null);
    try {
      const res = await fetch('/api/creatives', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'drive_folders', productId})});
      const json = await res.json();
      if (!res.ok) setBanner(json.error || 'Không thể tải thư mục.');
      else if (productId) setSubFolders(json.folders); else setProductFolders(json.folders);
    } catch { setBanner('Không thể tải thư mục Drive.'); }
    finally { setFolderLoading(false); }
  };
  const handlePreviewDrive = async () => {
    if (!driveProductFolder || !driveFolder) return;
    setPreviewingDrive(true); setBanner(null); setDrivePreview(null); setSelectedDriveIds([]); setSheetPlan(null);
    try {
      const res = await fetch("/api/creatives", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"preview_drive", scope:{productId:driveProductFolder, folderId:driveFolder}})});
      const json = await res.json();
      if (!res.ok) setBanner(json.error || "Không thể xem trước Drive.");
      else { setDrivePreview(json); setBanner(json.message); }
    } catch { setBanner("Không thể kết nối để xem trước Drive."); }
    finally { setPreviewingDrive(false); }
  };

  const handlePlanSheet = async () => {
    if (!drivePreview || !selectedDriveIds.length) return;
    setPlanningSheet(true); setSheetPlan(null); setBanner(null); setSyncStatus(null); setSyncResults(null);
    try {
      const res=await fetch('/api/creatives/selected-sheet-sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preview',ids:selectedDriveIds,scope:{productId:driveProductFolder,folderId:driveFolder}})});
      const json=await res.json(); if(!res.ok) throw new Error(json.error);
      setSheetPlan(json);
    } catch(e) {setBanner(e instanceof Error ? e.message : 'Không thể xem trước Sheet.');} finally {setPlanningSheet(false);}
  };
  const handleImportDrive = async () => {
    if (!drivePreview || !sheetPlan || importingDrive || !selectedDriveIds.length) return;
    if (!window.confirm('Xác nhận nhập file mới vào kho và cập nhật Sheet theo bảng xem trước? Đảm bảo không ai sửa Sheet trong lúc đồng bộ.')) return;
    setImportingDrive(true); setBanner(null); setSyncStatus('Đang kiểm tra và nhập file mới vào kho. Vui lòng không đóng trang hoặc nhấn lại.');
    let stage = 'nhập kho';
    try {
      const selected=drivePreview.files.filter(f=>selectedDriveIds.includes(f.id) && f.status==='new');
      if(selected.length){
        const res=await fetch('/api/creatives/import-drive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:true,selected,scope:{productId:driveProductFolder,folderId:driveFolder}})});
        const json=await res.json();if(!res.ok)throw new Error(json.error || 'Không thể nhập kho.');
      }
      stage = 'cập nhật Sheet';
      setSyncStatus('Đang cập nhật Sheet. Vui lòng không đóng trang hoặc nhấn lại.');
      const res=await fetch('/api/creatives/selected-sheet-sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'apply',confirm:true,hash:sheetPlan.hash,ids:selectedDriveIds,scope:{productId:driveProductFolder,folderId:driveFolder}})});
      const json=await res.json();if(!res.ok)throw new Error(`${json.error} File mới có thể đã được nhập vào kho; hãy kiểm tra và xem trước lại.`);
      const message = `Đã đồng bộ ${json.updatedCells} ô Sheet. Dòng không khớp được bỏ qua; hãy kiểm tra lại Sheet.`;
      setSyncResults(Array.isArray(json.rows) ? json.rows : null);
      setSheetPlan(null);setDrivePreview(null);setSelectedDriveIds([]);setSyncStatus(message);setBanner(message);
      try { await loadData(); } catch { setSyncStatus(`${message} Không thể tải lại danh sách kho; hãy làm mới trang để kiểm tra.`); }
    } catch(e) {
      const detail = e instanceof Error ? e.message : 'Lỗi không xác định.';
      const message = `Không hoàn tất bước ${stage}: ${detail} Kết quả có thể chưa đầy đủ; hãy kiểm tra kho và Sheet, sau đó xem trước lại trước khi thử. Không nhấn lại ngay.`;
      setSheetPlan(null);setSyncStatus(message);setBanner(message);
    }
    finally {setImportingDrive(false);}
  };

  const handleLifecycleChange = async (
    creativeId: number,
    lifecycleStatus: string
  ) => {
    const res = await fetch("/api/creatives", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: creativeId, lifecycleStatus }),
    });
    if (res.ok) {
      setCreativesList((prev) =>
        prev.map((c) => (c.id === creativeId ? { ...c, lifecycleStatus } : c))
      );
      setBanner("Đã cập nhật trạng thái vòng đời Creative.");
    }
  };

  const handlePullFromFanpage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/meta-posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pull_from_fanpage",
        pageMetaId: pullForm.pageMetaId,
        creativeId: pullForm.creativeId ? Number(pullForm.creativeId) : null,
        copyVersion: pullForm.copyVersion,
        ctaType: pullForm.ctaType,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setShowPullPostModal(false);
      setBanner(json.message);
      await loadData().catch(() => {});
    }
  };

  const handleAddManualCreative = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/creatives", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCreative),
    });
    if (res.ok) {
      setShowAddCreativeModal(false);
      setBanner("Đã thêm siêu dữ liệu Creative Drive vào PostgreSQL.");
      await loadData().catch(() => {});
    }
  };

  const filteredCreatives = filterAndSortCreatives(creativesList, {
    search, product: filterProduct, status: filterStatus, mediaType: filterType, size: filterSize, sort,
  });

  const creativeMapById = new Map(creativesList.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Kho Creative Google Drive & Kho Post ID (Cơ chế Lai)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chọn thư mục Drive, chọn media và xem trước trước khi đồng bộ kho và Sheet. File vẫn nằm trên Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
            <button
              onClick={() => setTab("drive")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                tab === "drive"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Kho Drive ({creativesList.length})
            </button>
            <button
              onClick={() => setTab("cache_posts")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                tab === "cache_posts"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cache & Post ID ({allPosts.length})
            </button>
          </div>
          <a href="/api/creatives/export" download="danh-muc-media.csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
            Xuất danh mục CSV
          </a>
          <button onClick={() => { setFolderPicker(true); void loadFolders(); }} disabled={previewingDrive || importingDrive || folderLoading}
            className="inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            Chọn thư mục Drive
          </button>
        </div>
      </div>

      <FeedbackBanner message={banner} onClose={() => setBanner(null)} />
      {folderPicker && <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm space-y-3">
        <div className="flex justify-between gap-3"><h2 className="font-semibold">Chọn thư mục cần quét</h2><button type="button" onClick={() => setFolderPicker(false)} className="text-blue-700">Đóng</button></div>
        <p className="text-slate-500">Chọn sản phẩm và thư mục con trực tiếp. Quét media trong thư mục đã chọn và tất cả thư mục lồng bên trong.</p>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Thư mục sản phẩm Drive" disabled={folderLoading || previewingDrive || importingDrive || planningSheet} value={driveProductFolder} onChange={e => { const id=e.target.value; setDriveProductFolder(id); setDriveFolder(""); setSubFolders([]); setDrivePreview(null); setSelectedDriveIds([]); setSheetPlan(null); if (id) void loadFolders(id); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Chọn sản phẩm</option>{productFolders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <select aria-label="Thư mục con Drive" disabled={!driveProductFolder || folderLoading || previewingDrive || importingDrive || planningSheet} value={driveFolder} onChange={e => {setDriveFolder(e.target.value); setDrivePreview(null); setSelectedDriveIds([]); setSheetPlan(null);}} className="rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Chọn thư mục</option>{subFolders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <button type="button" onClick={handlePreviewDrive} disabled={!driveFolder || folderLoading || previewingDrive || importingDrive || planningSheet} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{previewingDrive ? 'Đang quét…' : 'Xem trước thư mục'}</button>
          <button type="button" disabled={folderLoading || previewingDrive || importingDrive || planningSheet} onClick={() => {setDriveFolder(""); setDrivePreview(null); setSelectedDriveIds([]); if (driveProductFolder) {setSubFolders([]); void loadFolders(driveProductFolder);} else void loadFolders();}} className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700 disabled:opacity-50">Làm mới thư mục</button>
          {folderLoading && <span className="self-center text-slate-500">Đang tải thư mục…</span>}
        </div>
      </section>}
      {!drivePreview && syncStatus && <div role="status" aria-live="polite" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950"><p>{syncStatus}</p>{syncResults && <ul className="mt-2 divide-y divide-blue-100">{syncResults.map(row=><li key={row.fileId} className="py-2 break-all"><strong>{row.driveName}</strong> · {row.changes.length ? `Đã gửi ${row.changes.length} thay đổi Sheet` : row.reason}{row.row ? ` · dòng ${row.row}` : ''}</li>)}</ul>}<p className="mt-2 text-xs">Kết quả theo phản hồi lúc đồng bộ; hãy kiểm tra Sheet nếu cần xác nhận hiện trạng.</p></div>}
      {drivePreview && <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="flex justify-between gap-3"><h2 className="font-semibold">Xem trước Drive: {drivePreview.files.length} file — chưa nhập dữ liệu</h2><button onClick={() => setDrivePreview(null)} className="text-blue-700">Đóng</button></div>
        <p className="mt-2 text-slate-500">Chỉ hiển thị kết quả trong thư mục đã chọn; không thay đổi file hoặc cơ sở dữ liệu.</p>
        <p className="mt-2 text-slate-600">{Object.entries(drivePreview.counts).map(([status,count]) => `${driveStatusLabel[status] ?? status}: ${count}`).join(" · ")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={importingDrive || planningSheet || selectedDriveIds.length >= 50 || !drivePreview.files.some(f => ['new','existing'].includes(f.status) && !selectedDriveIds.includes(f.id))} onClick={() => {setSheetPlan(null); setSelectedDriveIds(current => Array.from(new Set([...current, ...drivePreview.files.filter(f => ['new','existing'].includes(f.status)).map(f => f.id)])).slice(0, 50));}} className="rounded-lg border border-blue-300 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50">Chọn file hợp lệ (tối đa 50)</button>
          <button type="button" disabled={importingDrive || planningSheet || selectedDriveIds.length === 0} onClick={() => {setSheetPlan(null); setSelectedDriveIds([]);}} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Bỏ chọn tất cả</button>
          <button type="button" disabled={importingDrive || planningSheet || !drivePreview.files.some(f => isAlreadyInCatalog(f.status) && selectedDriveIds.includes(f.id))} onClick={() => {setSheetPlan(null); setSelectedDriveIds(current => current.filter(id => !drivePreview.files.some(f => f.id === id && isAlreadyInCatalog(f.status))));}} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Bỏ chọn file đã có</button>
          <label className="inline-flex items-center gap-1.5 text-slate-700"><input type="checkbox" checked={hideExistingDrive} onChange={e => setHideExistingDrive(e.target.checked)} />Ẩn file đã có / trùng mã</label>
          <span className="text-slate-500" aria-live="polite">Đã chọn {selectedDriveIds.length}/50</span>
        </div>
        <ul className="mt-3 max-h-64 overflow-auto divide-y divide-slate-100">{orderDrivePreview(drivePreview.files, hideExistingDrive).map((f,i) => <li key={`${f.id}-${i}`} className="py-2 break-all"><label><input type="checkbox" className="mr-2" disabled={!['new','existing'].includes(f.status) || importingDrive || planningSheet || (!selectedDriveIds.includes(f.id) && selectedDriveIds.length >= 50)} checked={selectedDriveIds.includes(f.id)} onChange={e => {setSheetPlan(null); setSelectedDriveIds(current => e.target.checked ? [...current, f.id] : current.filter(id => id !== f.id));}} />{f.productCode} / {f.month} / {f.name} <span className="text-slate-400">({f.mimeType})</span> — {driveStatusLabel[f.status] ?? f.status}{f.sizeBytes && Number(f.sizeBytes) >= 80_000_000 ? ' · ≥ 80 MB' : ''}</label></li>)}</ul>
        <p className="mt-3 text-slate-500">Chọn tối đa 50 file mới hoặc đã có mỗi lần. File trùng mã hoặc không rõ không thể chọn. Tên file phải bắt đầu bằng mã media duy nhất, ví dụ M001_ten.mp4. Mục trùng được bỏ qua; nếu file thay đổi hoặc không rõ sản phẩm, lượt nhập sẽ dừng để kiểm tra.</p>
        <button type="button" onClick={handlePlanSheet} disabled={!selectedDriveIds.length || importingDrive || previewingDrive || planningSheet} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{planningSheet ? 'Đang kiểm tra…' : `Xem trước đồng bộ (${selectedDriveIds.length})`}</button>
        {syncStatus && <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-blue-300 bg-blue-50 p-3 text-blue-950 break-words">{syncStatus}</div>}
        {sheetPlan && <div className="mt-4 rounded-lg border border-amber-300 p-3 space-y-2"><h3 className="font-semibold">Xác nhận thay đổi trên Sheet</h3><p>Nếu Sheet đã có tên, tên hiện tại và tên Drive được hiển thị bên dưới, kể cả khi trùng. Ô công thức hoặc thông tin xung đột được bỏ qua. Xác nhận chỉ sau khi kiểm tra; không chỉnh Sheet trong lúc đồng bộ. Thay đổi tên ở cột P có thể làm thay đổi tên ADS theo công thức trong Sheet, không đổi tên quảng cáo trên Meta.</p><div className="max-h-80 overflow-auto">{sheetPlan.rows.map(r=><div key={r.fileId} className="border-t py-2 break-all"><strong>{r.code || r.fileId} {r.row ? `· dòng ${r.row}` : ''}</strong> — {r.reason}<p>Tên Sheet: {r.existingName || '—'} · Tên Drive: {r.driveName}</p>{r.changes.map(c=><p key={c.column}>Cột {c.column}: {c.before || '—'} → {c.after}</p>)}</div>)}</div><button type="button" onClick={handleImportDrive} disabled={importingDrive} className="rounded-lg bg-emerald-700 px-4 py-2 text-white font-semibold disabled:opacity-50">{importingDrive?'Đang đồng bộ…':'Xác nhận đồng bộ kho và Sheet'}</button></div>}
        {drivePreview.warnings.length > 0 && <details className="mt-3 text-amber-700"><summary>{drivePreview.warnings.length} mục bị bỏ qua</summary><ul className="max-h-40 overflow-auto">{drivePreview.warnings.slice(0,100).map((w,i)=><li key={i}>{w}</li>)}</ul></details>}
      </section>}


      <MediaSheetBulk />
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : tab === "drive" ? (
        <DriveCreativeGrid
          creatives={filteredCreatives}
          allCreativesCount={creativesList.length}
          sizeWarningCount={creativesList.filter((c) => c.sizeWarning).length}
          productsList={productsList}
          filterProduct={filterProduct}
          filterStatus={filterStatus}
          search={search} filterType={filterType} filterSize={filterSize} sort={sort}
          onSearch={setSearch} onChangeFilterType={setFilterType} onChangeFilterSize={setFilterSize} onChangeSort={setSort}
          onResetFilters={() => { setSearch(""); setFilterProduct("ALL"); setFilterStatus("ALL"); setFilterType("ALL"); setFilterSize("ALL"); setSort("newest"); }}
          onChangeFilterProduct={setFilterProduct}
          onChangeFilterStatus={setFilterStatus}
          onChangeLifecycle={handleLifecycleChange}
          onOpenPreview={setPreviewCreative}
          onOpenAddModal={() => setShowAddCreativeModal(true)}
        />
      ) : (
        <PostIdAndCacheSection
          allPosts={allPosts}
          allCache={allCache}
          creativeMapById={creativeMapById}
          onOpenPullModal={() => setShowPullPostModal(true)}
          onCopyPostId={(id) => {
            navigator.clipboard?.writeText(id);
            setBanner(`Đã sao chép Post ID ${id}`);
          }}
        />
      )}

      <DriveVideoPreviewModal
        creative={previewCreative}
        onClose={() => setPreviewCreative(null)}
      />

      <PullFanpagePostModal
        open={showPullPostModal}
        fanpages={fanpages}
        creativesList={creativesList}
        form={pullForm}
        onChange={setPullForm}
        onSubmit={handlePullFromFanpage}
        onClose={() => setShowPullPostModal(false)}
      />

      <AddDriveCreativeModal
        open={showAddCreativeModal}
        productsList={productsList}
        form={newCreative}
        onChange={setNewCreative}
        onSubmit={handleAddManualCreative}
        onClose={() => setShowAddCreativeModal(false)}
      />
    </div>
  );
}
