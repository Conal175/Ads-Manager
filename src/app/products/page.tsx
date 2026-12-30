"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import type { ProductWithKpiDTO } from "@/types/domain";

export default function ProductsKpiPage() {
  const [items, setItems] = useState<ProductWithKpiDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const [showNewProductModal, setShowNewProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductWithKpiDTO | null>(null);
  const [editForm, setEditForm] = useState({ code: "", name: "", category: "" });
  const [editError, setEditError] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      const json = await res.json();
      setItems(json.products || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openEditProduct = (prod: ProductWithKpiDTO) => {
    setEditingProduct(prod);
    setEditForm({ code: prod.code, name: prod.name, category: prod.category });
    setEditError("");
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!editingProduct && !showNewProductModal) || editBusy) return;
    setEditBusy(true);
    setEditError("");
    try {
      const res = await fetch(editingProduct ? `/api/products/${editingProduct.id}` : "/api/products", {
        method: editingProduct ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editForm, expectedCode: editingProduct?.code, catalogOnly:true }),
      });
      const json = await res.json();
      if (!res.ok) { setEditError(json.error || "Không thể cập nhật sản phẩm."); return; }
      setEditingProduct(null);setShowNewProductModal(false);
      setBanner(`Đã cập nhật sản phẩm ${json.product.code}.`);
      await loadProducts();
    } catch { setEditError("Không thể kết nối. Vui lòng thử lại."); }
    finally { setEditBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Sản phẩm
          </h1>
        </div><button onClick={()=>{setEditForm({code:'',name:'',category:''});setEditError('');setShowNewProductModal(true)}}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Khai báo Sản phẩm mới
        </button>
      </div>

      <FeedbackBanner message={banner} onClose={() => setBanner(null)} />

      {loading?'Đang tải…':items.map(prod=><div key={prod.id} className="pulse-panel flex justify-between"><div><b>{prod.code} · {prod.name}</b><p>{prod.category}</p></div><button onClick={()=>openEditProduct(prod)}>Chỉnh sửa</button></div>)}
      {(editingProduct || showNewProductModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-product-title">
          <form onSubmit={saveProduct} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h2 id="edit-product-title" className="text-lg font-bold">{editingProduct?"Chỉnh sửa sản phẩm":"Thêm sản phẩm"}</h2>
            <p className="text-sm text-slate-600">Đổi mã không tự sửa tên trên Meta, Sheet hoặc Drive. Mã có dữ liệu liên quan sẽ bị chặn để tránh sai lệch.</p>
            {([['code', 'Mã sản phẩm'], ['name', 'Tên sản phẩm'], ['category', 'Danh mục']] as const).map(([key, label]) => (
              <label key={key} className="block text-sm font-medium text-slate-700">{label}<input required maxLength={key === 'code' ? 40 : 200} value={editForm[key]} onChange={e => setEditForm({ ...editForm, [key]: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
            ))}
            {editError && <p role="alert" className="text-sm text-red-700">{editError}</p>}
            <div className="flex justify-end gap-2"><button type="button" disabled={editBusy} onClick={() => {setEditingProduct(null);setShowNewProductModal(false)}} className="rounded-lg border px-4 py-2 text-sm">Hủy</button><button disabled={editBusy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{editBusy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>
          </form>
        </div>
      )}

    </div>
  );
}
