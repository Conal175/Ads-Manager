"use client";

import React from "react";
import {
  ShieldCheck,
  XCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import type { PreflightCheckItem, TranslatedMetaError } from "@/lib/meta-errors";

interface PreflightAndNamingPanelProps {
  generatedCampaignName: string;
  generatedAdsetName: string;
  generatedAdName: string;
  preflightChecks: PreflightCheckItem[];
  canLaunch: boolean;
  translatedError: TranslatedMetaError | null;
  launching: boolean;
  launchSteps: Array<{ step: string; status: string; detail: string }>;
  onFixField: (field: string) => void;
  onSaveDraft: () => void;
  onLaunchPaused: () => void;
  advancedChecks?: React.ReactNode;
}

export function PreflightAndNamingPanel({
  preflightChecks,
  canLaunch,
  translatedError,
  launching,
  launchSteps,
  onFixField,
  advancedChecks,
}: PreflightAndNamingPanelProps) {
  return (
    <div className="lg:col-span-5 space-y-5">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            Kiểm tra
          </h3>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
              canLaunch
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {!preflightChecks.length?"Chưa có kết quả":canLaunch ? "Kiểm tra nội bộ đạt" : "Cần rà soát"}
          </span>
        </div>

        {preflightChecks.some(c=>c.level==='error'||(c.level==='warning'&&c.field!=='status'))&&<details open={preflightChecks.some(c=>c.level==='error')} className="rounded-lg border p-3 text-xs"><summary className="cursor-pointer font-semibold">{preflightChecks.filter(c=>c.level==='error').length} lỗi · {preflightChecks.filter(c=>c.level==='warning'&&c.field!=='status').length} cảnh báo</summary>
        <div className="mt-3 space-y-2">
          {preflightChecks.filter(c=>c.level==='error'||(c.level==='warning'&&c.field!=='status')).map((chk) => (
            <div
              key={chk.id}
              className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                chk.level === "error"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : chk.level === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-emerald-50/40 border-emerald-200/70 text-slate-800"
              }`}
            >
              {chk.level === "error" ? (
                <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              ) : chk.level === "warning" ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">{chk.title}</div>
                <div className="text-[11px] opacity-85 mt-0.5">{chk.detail}</div>
                {chk.level !== 'pass' && chk.field !== 'status' && <button type="button" onClick={() => onFixField(chk.field)} className="mt-1 font-semibold underline">Sửa ngay</button>}
              </div>
            </div>
          ))}
        </div></details>}

        {translatedError && (
          <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-300 text-xs text-red-900 space-y-1">
            <div className="font-bold text-red-800">
              Biên dịch lỗi Meta API (Code {translatedError.code}
              {translatedError.subcode
                ? ` / Subcode ${translatedError.subcode}`
                : ""}
              ): {translatedError.title}
            </div>
            <div>
              <strong>Nguyên nhân:</strong> {translatedError.cause}
            </div>
            <div>
              <strong>Hướng xử lý:</strong> {translatedError.fix}
            </div>
          </div>
        )}

        {advancedChecks}

      </div>

      {launchSteps.length > 0 && (
        <details><summary className="cursor-pointer text-sm">Chi tiết kỹ thuật</summary><div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-bold text-emerald-900">
            Nhật ký chuỗi lệnh Meta Marketing API vừa thực thi:
          </div>
          {launchSteps.map((s, idx) => (
            <div
              key={idx}
              className="text-xs bg-white p-2.5 rounded-lg border border-emerald-100"
            >
              <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {s.step}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">{s.detail}</div>
            </div>
          ))}
        </div></details>
      )}
    </div>
  );
}
