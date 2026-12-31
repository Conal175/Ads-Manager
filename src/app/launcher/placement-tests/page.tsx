import {pairs,testActor} from '@/lib/placement-test-source';
import Runner from './Runner';
export const dynamic='force-dynamic';
export default async function Page(){
 const actor=await testActor();
 if(!actor)return <p>Cần đăng nhập bằng tài khoản quản trị.</p>;
 const rows=await pairs(actor);
 return <main className="mx-auto max-w-4xl p-6 space-y-4">
  <h1 className="text-xl font-bold">Kiểm tra vị trí quảng cáo</h1>
  <p>Chỉ kiểm tra nhóm bằng validate_only. Không tạo quảng cáo. Giữ trang mở khi chạy.</p>
  {!rows.length&&<p>Chưa tìm thấy cặp nhóm có Bảng tin video trong cùng lần gửi lỗi.</p>}
  {rows.map(x=><section key={x.first_id} className="rounded-xl border p-4 space-y-3">
   <h2 className="font-semibold">{x.first_plan.campaignName} · {x.campaign_id}</h2>
   <p>{x.first_plan.adsetName} · {x.first_plan.dailyBudgetMinor} / {x.second_plan.adsetName} · {x.second_plan.dailyBudgetMinor}</p>
   <Runner first={x.first_id} second={x.second_id}/>
   <details><summary>Kiểm thử mở rộng trên nhóm 1</summary><Runner extra first={x.first_id} second={x.second_id}/></details>
  </section>)}
 </main>
}
