import {Operations} from '@/components/reports/Operations';
import {StoredMediaOverview} from '@/components/reports/StoredMediaOverview';
import {ConnectionOverview} from '@/components/reports/ConnectionOverview';
export default function DashboardPage(){
 return <div className="space-y-6">
  <div className="space-y-4"><Operations mode="home"/><details className="pulse-panel"><summary className="cursor-pointer font-semibold">Chi tiết media đã lưu riêng</summary><div className="mt-4"><StoredMediaOverview/></div></details></div>
  <details className="pulse-panel"><summary className="cursor-pointer font-semibold">Trạng thái kết nối</summary><div className="mt-4"><ConnectionOverview/></div></details>
 </div>;
}
