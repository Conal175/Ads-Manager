import {uniqueAccounts} from './launcher-account-selection';
import type {LauncherSettings} from './launcher-settings';

export function estimateDraftBudget(ids:string[], accounts:{metaId:string;currency?:string|null}[],
  settings:LauncherSettings, daily:number):string {
  const selected=uniqueAccounts(ids);
  if (!selected.length) return 'Chọn tài khoản để tính dự toán.';
  if (settings.campaignMode!=='new') return 'Chỉ tính dự toán khi tạo chiến dịch mới.';
  const currencies=new Map(accounts.map(a=>[a.metaId.replace(/^act_/,''),a.currency]));
  if (!selected.every(id=>currencies.get(id.replace(/^act_/,''))==='VND'))
    return 'Chỉ tính tổng khi tất cả tài khoản đã xác định dùng VNĐ.';
  const campaign=settings.budgetLevel==='campaign';
  if (!campaign && settings.budgetLevel!=='adset') return 'Chọn cấp ngân sách ở bước 2.';
  if (campaign && !['daily','lifetime'].includes(settings.budgetType)) return 'Chọn kỳ ngân sách.';
  const lifetimeGroup=!campaign && settings.groupPeriod==='lifetime';
  const amount=lifetimeGroup ? (/^\d+$/.test(settings.groupTotal.trim())?Number(settings.groupTotal):0) : campaign ? (/^\d+$/.test(settings.budgetAmount.trim())?Number(settings.budgetAmount):0) : daily;
  const total=amount*selected.length;
  if (!Number.isSafeInteger(amount) || amount<=0 || !Number.isSafeInteger(total)) return 'Kiểm tra số tiền đã nhập.';
  const period=lifetimeGroup || (campaign && settings.budgetType==='lifetime')?'trọn đời':'mỗi ngày';
  return `${total.toLocaleString('vi-VN')} VNĐ ${period} nếu mỗi tài khoản có 1 ${campaign?'chiến dịch':'nhóm'}.`;
}
