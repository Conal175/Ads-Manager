"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bell,
  Send,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { formatDateTimeVi } from "@/lib/format";

interface SyncLogItem {
  id: number;
  jobName: string;
  status: "success" | "error" | "throttled";
  itemsProcessed: number;
  durationMs: number;
  rateLimitPct: number;
  message: string;
  createdAt: string;
}

interface TelegramAlertItem {
  id: number;
  streamType: "realtime" | "scheduled";
  alertCategory: string;
  title: string;
  body: string;
  deepLinkPath: string;
  dedupKey: string;
  deliveryStatus: string;
  createdAt: string;
}

const JOB_LABELS: Record<string, { name: string; schedule: string }> = {
  meta_insights: { name: "Meta Insights 3 cấp", schedule: "Mỗi 30–60 phút" },
  meta_backfill_3d: { name: "Backfill 3 ngày (Khớp trễ)", schedule: "02:00 sáng hàng ngày" },
  meta_assets: { name: "Đồng bộ Tài sản BM", schedule: "Mỗi 30 phút" },
  google_drive: { name: "Quét Kho Creative Drive", schedule: "Mỗi 60 phút" },
  google_sheets: { name: "Đối soát Google Sheets", schedule: "Mỗi 60 phút" },
  rule_engine: { name: "Quét quy tắc Action Center", schedule: "11:00 / 16:00 / 22:00" },
  ai_briefing: { name: "Bản tin AI Briefing", schedule: "07:30 sáng hàng ngày" },
};

export default function SystemHealthPage() {
  const [logs, setLogs] = useState<SyncLogItem[]>([]);
  const [alerts, setAlerts] = useState<TelegramAlertItem[]>([]);
  const [streamFilter, setStreamFilter] = useState<"all" | "realtime" | "scheduled">("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadSystem = useCallback(async () => {
    try {
      const res = await fetch("/api/system?logs=1");
      const json = await res.json();
      if(!res.ok)throw Error();
      setLogs(json.logs || []);
      setAlerts(json.alerts || []);
    } catch {setBanner("Chưa tải được nhật ký.")} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSystem();
  }, [loadSystem]);

  const triggerAction = async (payload: Record<string, unknown>, busyKey: string) => {
    setBusy(busyKey);
    setBanner(null);
    try {
      const res = await fetch("/api/system", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok) {
        setBanner(json.message);
        await loadSystem();
      }
    } finally {
      setBusy(null);
    }
  };

  const filteredAlerts = alerts.filter(
    (a) => streamFilter === "all" || a.streamType === streamFilter
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Nhật ký gần đây
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Hiển thị tối đa 30 mục gần nhất của mỗi loại.
          </p>
        </div>
        <button
          onClick={() => triggerAction({ action: "test_telegram" }, "test_tg")}
          disabled={busy === "test_tg"}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" />
          {busy === "test_tg" ? "Đang gửi..." : "Gửi tin nhắn thử Telegram"}
        </button>
      </div>

      {banner && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {banner}
          </span>
          <button onClick={() => setBanner(null)} className="text-xs underline">
            Đóng
          </button>
        </div>
      )}

      {/* Bottom 2-Column Layout: Telegram 2-Stream Alerts + Sync Logs Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Telegram 2-Stream Alerts */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                Cảnh báo Telegram (2 Luồng)
              </h2>
              <p className="text-[11px] text-slate-500">
                Theo dõi trạng thái gửi thông báo.
              </p>
            </div>
            <select
              value={streamFilter}
              onChange={(e) =>
                setStreamFilter(e.target.value as "all" | "realtime" | "scheduled")
              }
              className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="all">Tất cả</option>
              <option value="realtime">Khẩn cấp</option>
              <option value="scheduled">Định kỳ</option>
            </select>
          </div>

          <div className="p-4 space-y-3 max-h-[520px] overflow-y-auto">
            {loading ? (
              <div className="h-40 animate-pulse bg-slate-100 rounded-lg" />
            ) : (
              filteredAlerts.map((al) => (
                <div
                  key={al.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    al.streamType === "realtime"
                      ? "bg-red-50/40 border-red-200"
                      : "bg-slate-50/70 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        al.streamType === "realtime"
                          ? "bg-red-100 text-red-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {al.streamType === "realtime" ? "Luồng khẩn cấp" : "Luồng định kỳ"}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatDateTimeVi(al.createdAt)}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900">{al.title}</div>
                  <p className="text-slate-600 leading-relaxed">{al.body}</p>
                  <div className="pt-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-400 truncate max-w-[180px]">
                      {al.deliveryStatus}
                    </span>
                    <Link
                      href={al.deepLinkPath || "/"}
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                    >
                      Mở màn hình xử lý ({al.deepLinkPath})
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sync Logs Table */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Nhật ký Tác vụ nền (<code>sync_logs</code>)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các lần đồng bộ đã ghi nhận.
            </p>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 sticky top-0">
                  <th className="py-2.5 px-4">Thời gian</th>
                  <th className="py-2.5 px-3">Tác vụ</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3 text-right">Thời lượng / Tải</th>
                  <th className="py-2.5 px-4">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTimeVi(log.createdAt)}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {JOB_LABELS[log.jobName]?.name || log.jobName}
                    </td>
                    <td className="py-3 px-3">
                      {log.status === "success" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Thành công
                        </span>
                      ) : log.status === "throttled" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          Giãn chu kỳ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold">
                          <ShieldAlert className="w-3 h-3" />
                          Lỗi
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap text-slate-600">
                      {log.durationMs} ms
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">{log.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
