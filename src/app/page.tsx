import {StoredMediaOverview} from '@/components/reports/StoredMediaOverview';
import {ConnectionOverview} from '@/components/reports/ConnectionOverview';
import {ActionCenter} from '@/components/actions/ActionCenter';
export default function DashboardPage(){
 return <main className="space-y-7"><header><h1 className="text-2xl font-bold text-slate-900">Tổng quan & đề xuất</h1><p className="mt-2 text-sm text-slate-600">Xem hiệu quả media đã lưu và quản lý đề xuất tại một nơi.</p></header><ConnectionOverview/><StoredMediaOverview/><details className="rounded-xl border bg-white p-5"><summary className="cursor-pointer font-semibold">Đề xuất cũ từ dữ liệu nội bộ — không dùng quy tắc đánh giá mới</summary><div className="mt-5"><ActionCenter/></div></details></main>;
}
