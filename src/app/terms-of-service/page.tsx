import {PolicyPage} from '@/components/PolicyPage';

export const metadata={title:'Điều khoản sử dụng · ADS Manager',description:'Điều khoản sử dụng của ứng dụng ADS Manager'};
export default function Page(){
 return <PolicyPage title="Điều khoản sử dụng" sections={[
  [
    "Quyền truy cập",
    "Chỉ sử dụng ADS Manager cho các tài khoản, Trang và doanh nghiệp mà bạn được phép quản lý. Giữ an toàn thông tin đăng nhập và thông báo cho quản trị viên khi nghi ngờ tài khoản bị sử dụng trái phép."
  ],
  [
    "Nội dung và quyền sở hữu",
    "Bạn giữ quyền đối với nội dung do bạn cung cấp và cho phép ứng dụng xử lý nội dung trong phạm vi cần thiết cho các thao tác bạn yêu cầu. Chỉ sử dụng tài liệu có quyền sử dụng hợp lệ. Tuân thủ chính sách của Meta và các quy định áp dụng."
  ],
  [
    "Ngân sách và phân phối",
    "Kiểm tra tài khoản, ngân sách, đối tượng, nội dung và trạng thái trước khi xác nhận. Khi bật chiến dịch, các nhóm và quảng cáo đang bật có thể phát sinh chi phí. Kết quả kiểm tra cấu hình không bảo đảm Meta sẽ phê duyệt hoặc phân phối quảng cáo."
  ],
  [
    "Giới hạn và ngừng sử dụng",
    "Quyền truy cập có thể bị hạn chế để bảo vệ tài khoản hoặc xử lý vi phạm. Khi ngừng sử dụng, hãy kiểm tra các chiến dịch trên Meta và thu hồi quyền kết nối. Gỡ ứng dụng không tự dừng các chiến dịch. Xem chính sách quyền riêng tư và hướng dẫn xóa dữ liệu để liên hệ."
  ]
]}></PolicyPage>
}