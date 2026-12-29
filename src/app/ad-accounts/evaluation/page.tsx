import {Operations} from '@/components/reports/Operations';
import {EvaluationWorkspace} from '@/components/reports/EvaluationWorkspace';
export default function EvaluationPage(){return <div className="space-y-4"><Operations mode="report"/><details className="pulse-panel"><summary className="cursor-pointer font-semibold">Báo cáo chi tiết 4 cấp, Excel và lịch sử thủ công</summary><div className="mt-4"><EvaluationWorkspace/></div></details></div>;}
