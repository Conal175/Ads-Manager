import {StoredMediaOverview} from '@/components/reports/StoredMediaOverview';
import {ConnectionOverview} from '@/components/reports/ConnectionOverview';
export default function DashboardPage(){
 return <div className="space-y-6">
  <header><h1 className="text-2xl font-bold text-slate-900">Tổng quan</h1>
   <p className="mt-1 text-sm text-slate-600">Trạng thái kết nối và hiệu quả nội dung theo dữ liệu đã lưu.</p>
  </header>
  <ConnectionOverview/>
  <StoredMediaOverview/>
 </div>;
}
