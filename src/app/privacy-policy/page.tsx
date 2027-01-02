import {PolicyPage} from '@/components/PolicyPage';

export const metadata={title:'Chính sách quyền riêng tư · ADS Manager',description:'Chính sách quyền riêng tư của ứng dụng ADS Manager'};
export default function Page(){
 return <PolicyPage title="Chính sách quyền riêng tư" sections={[
  [
    "Phạm vi",
    "ADS Manager (AdsPulse OS) là công cụ nội bộ do nhóm quản trị ADS Manager vận hành. Chính sách này áp dụng cho người sử dụng công cụ và người tương tác với các Trang Facebook được kết nối."
  ],
  [
    "Dữ liệu và mục đích",
    "Chúng tôi xử lý email, mã người dùng, vai trò và phiên đăng nhập để xác thực và phân quyền. Với tài sản được cấp quyền, chúng tôi đọc thông tin Trang, tài khoản quảng cáo, bài viết, video, bình luận, mã người tương tác và số liệu hiệu quả để quản lý nội dung, phản hồi bình luận và lập báo cáo."
  ],
  [
    "Quảng cáo và tích hợp",
    "Các bản nháp, nội dung, thiết lập đối tượng, ngân sách, mã Pixel, mã chiến dịch và lịch sử lỗi phục vụ tạo, đối chiếu và xử lý sự cố quảng cáo. Khi người dùng yêu cầu, nội dung và thông số được gửi đến Meta. Tệp và dữ liệu đối soát có thể lấy từ Google Drive hoặc Sheets đã kết nối."
  ],
  [
    "Ai có thể xử lý dữ liệu",
    "Quyền truy cập nội bộ phụ thuộc vai trò và tài sản được giao. Vercel cung cấp hạ tầng ứng dụng, Supabase cung cấp cơ sở dữ liệu và xác thực. Nếu bật các tích hợp tùy chọn, thông tin báo cáo có thể chuyển tới dịch vụ AI hoặc Telegram đã cấu hình để phân tích hoặc gửi cảnh báo. Dữ liệu có thể được xử lý tại quốc gia khác với nơi bạn sinh sống."
  ],
  [
    "Thời gian lưu và bảo mật",
    "Chúng tôi lưu dữ liệu trong thời gian cần thiết để quản lý tài sản, đối soát và giải quyết lỗi. Khi không còn cần thiết hoặc khi có yêu cầu hợp lệ, dữ liệu sẽ được xóa hoặc ẩn danh, trừ phần cần giữ để thực hiện nghĩa vụ pháp lý hoặc giải quyết tranh chấp. Các bản sao lưu có thể còn tồn tại đến hết chu kỳ lưu trữ. Ứng dụng dùng phiên đăng nhập và kiểm soát truy cập. Không chia sẻ thông tin xác thực qua biểu mẫu liên hệ."
  ],
  [
    "Quyền của bạn",
    "Bạn có thể yêu cầu truy cập, sửa, hạn chế sử dụng hoặc xóa dữ liệu, và ngắt kết nối ứng dụng trong phần cài đặt Facebook. Xem hướng dẫn xóa dữ liệu bên dưới để gửi yêu cầu hoặc khiếu nại."
  ]
]}></PolicyPage>
}