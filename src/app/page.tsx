import {StoredMediaOverview} from '@/components/reports/StoredMediaOverview';
import {ActionCenter} from '@/components/actions/ActionCenter';
export default function DashboardPage(){
 return <main className="space-y-7"><header><h1 className="text-2xl font-bold text-slate-900">Tổng quan & đề xuất</h1><p className="mt-2 text-sm text-slate-600">Xem hiệu quả media đã lưu và quản lý đề xuất tại một nơi.</p></header><StoredMediaOverview/><div className="border-t border-slate-200 pt-6"><ActionCenter/></div></main>;
}
