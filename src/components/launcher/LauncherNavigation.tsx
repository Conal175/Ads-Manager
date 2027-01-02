'use client';
import React from 'react';
import type {PreflightCheckItem} from '@/lib/meta-errors';

export const launcherSteps = [
 {label:'Khởi tạo',target:'launcher-section-1',fields:['adAccountMetaId','productCode']},
 {label:'Chiến dịch',target:'launcher-section-2',fields:['spendingLimit','campaignId','budgetType','budgetAmount','budgetLevel']},
 {label:'Nhóm quảng cáo',target:'launcher-section-3',fields:['groupTotal','startTime','timeZone','ageMin','ageMax','destinationUrl','pixelOrDatasetId','conversionEvent','trackingUrl','bidAmount','bidStrategy','placements','dailyBudget','targetPresetCodes','endTime']},
 {label:'Quảng cáo',target:'launcher-section-4',fields:['pageMetaId','creativeId','effectiveObjectStoryId','ctaType']},
 {label:'Nhân bản nháp',target:'launcher-section-5',fields:[]},
 {label:'Kiểm tra và đăng',target:'launcher-checks',fields:['status']},
] as const;

export function goToLauncherTarget(id:string) {
 const element=document.getElementById(id);
 if (!element) return;
 let parent:HTMLElement|null=element;
 while(parent) { if(parent instanceof HTMLDetailsElement) parent.open=true; parent=parent.parentElement; }
 element.scrollIntoView({behavior:'smooth',block:'start'});
 if (element instanceof HTMLElement) element.focus({preventScroll:true});
}

export type StepStatus = 'empty'|'progress'|'complete'|'warning'|'error';
export function getStepStatus({visited,complete,errors,warnings}:{visited:boolean;complete:boolean;errors:number;warnings:number}):StepStatus {
 if (!visited) return 'empty';
 if (errors) return 'error';
 if (warnings) return 'warning';
 return complete ? 'complete' : 'progress';
}
export function LauncherNavigation({checks,selected,onSelect,visited=[],complete=[],pageAtGroup=false}:{checks:PreflightCheckItem[];selected:number;onSelect:(step:number)=>void;visited?:number[];complete?:number[];pageAtGroup?:boolean}) {
 return <nav aria-label="Điều hướng soạn quảng cáo" className="space-y-3 text-sm">
  <h2 className="font-semibold text-slate-900">Các bước thiết lập</h2>
  <ol className="space-y-1">{launcherSteps.map((step,index)=>{
   const related=checks.filter(check=>check.field==="pageMetaId"?index===(pageAtGroup?2:3):(step.fields as readonly string[]).includes(check.field));
   const errors=related.filter(c=>c.level==='error').length;
   const warnings=related.filter(c=>c.level==='warning').length;
   const state=getStepStatus({visited:visited.includes(index)||index===selected,complete:complete.includes(index),errors,warnings});
   const status=index===selected ? '● Đang thực hiện' + (errors ? ` · Có lỗi (${errors})` : warnings ? ' · Cảnh báo' : '') : state==='error'?`✕ Có lỗi (${errors})`:state==='warning'?'⚠ Cần kiểm tra':state==='complete'?'✓ Hoàn thành thông tin cơ bản':state==='progress'?'Chưa hoàn tất':'○ Chưa thiết lập';
   const color=selected===index?'text-blue-700':state==='error'?'text-red-700':state==='warning'?'text-amber-700':state==='complete'?'text-emerald-700':state==='progress'?'text-blue-700':'text-slate-500';
   return <li key={step.label}><button type="button" aria-current={selected===index?'step':undefined} onClick={()=>onSelect(index)} className={`w-full rounded-lg border px-3 py-2 text-left ${selected===index?'border-blue-600 bg-blue-50':'border-slate-200 bg-white'}`}><span className="font-semibold">{index+1}. {step.label}</span><span className={`mt-1 block text-xs ${color}`}>{status}</span></button></li>;
  })}</ol>

 </nav>;
}
