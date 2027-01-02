import {PolicyPage} from '@/components/PolicyPage';
import Contact from './Contact';
export const metadata={title:'Hướng dẫn xóa dữ liệu · ADS Manager',description:'Hướng dẫn xóa dữ liệu của ứng dụng ADS Manager'};
export default function Page(){
 return <PolicyPage title="Hướng dẫn xóa dữ liệu" sections={[
  [
    "1. Ngắt kết nối nếu cần",
    "Trong phần Cài đặt Facebook, tìm Ứng dụng và trang web hoặc Tiện ích tích hợp cho doanh nghiệp, chọn ADS Manager và gỡ quyền truy cập nếu ứng dụng xuất hiện. Bạn cũng có thể gửi yêu cầu bên dưới mà không cần đăng nhập."
  ],
  [
    "2. Xác định dữ liệu",
    "Cung cấp email liên hệ, tên hoặc mã Trang, tài khoản hay bài viết có liên quan và phạm vi muốn xóa. Không gửi mật khẩu, mã xác thực, token hoặc giấy tờ tùy thân."
  ],
  [
    "3. Xác minh và xử lý",
    "Nhóm quản trị sẽ xác minh quyền của người yêu cầu, rà soát dữ liệu lưu trong ADS Manager và phản hồi qua email về kết quả hoặc phần cần lưu lại cùng lý do. Việc xóa dữ liệu tại đây không tự xóa bài viết, quảng cáo hoặc tài sản gốc lưu tại Meta hay Google."
  ]
]}><Contact/></PolicyPage>
}