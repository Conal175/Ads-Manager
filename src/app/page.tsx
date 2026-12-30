import {Operations} from '@/components/reports/Operations';
import {ConnectionOverview} from '@/components/reports/ConnectionOverview';
export default function Page(){return <div className="space-y-4"><Operations mode="home"/><details className="pulse-panel"><summary>Trạng thái kết nối</summary><ConnectionOverview/></details></div>}
