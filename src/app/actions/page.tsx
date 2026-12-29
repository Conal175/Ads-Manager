import {Operations} from '@/components/reports/Operations';
import {ActionCenter} from '@/components/actions/ActionCenter';
export default function ActionCenterPage(){return <div className="space-y-4"><Operations mode="actions"/><details className="pulse-panel"><summary className="cursor-pointer font-semibold">Đề xuất nội bộ cũ</summary><div className="mt-4"><ActionCenter/></div></details></div>;}
