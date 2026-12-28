/** The scheduled Sheet writer has been retired; old invocations cannot trigger writes. */
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({error:'Đồng bộ theo lịch đã được hủy.'}, {status:410, headers:{'Cache-Control':'no-store'}});
}
