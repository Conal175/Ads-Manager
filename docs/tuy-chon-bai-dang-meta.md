# Tùy chọn bài đăng Meta

Tài liệu Page Feed của Meta (https://developers.facebook.com/docs/graph-api/reference/page/feed/) mô tả `place` là ID Trang của địa điểm, cảm xúc dùng `og_action_type_id`, `og_object_id` (tùy chọn `og_icon_id`), và bài liên kết có thể dùng `call_to_action` với URL giống `link`. Không mặc định những tham số này áp dụng cho endpoint ảnh/video. Meta có thể từ chối, bỏ qua hoặc hiển thị khác tùy phiên bản, Trang và quyền; trả ID không chứng minh nút/cảm xúc/địa điểm đã hiển thị.

Đã xây giao diện cho bài đơn không có ảnh/video, nhập URL HTTPS, lựa chọn CTA giới hạn, ID địa điểm và ID cảm xúc. Yêu cầu xem lại lưu các giá trị đó trong DB, chỉ admin xem và xác nhận riêng, claim một lần, gửi lại đúng giá trị từ DB. Bản nháp chưa lưu các tùy chọn này. Không hỗ trợ tìm theo địa chỉ, xác minh tên địa điểm hay danh mục cảm xúc; cần ID hợp lệ từ Meta. Chưa xác minh thực tế CTA, cảm xúc, địa điểm, hẹn giờ hoặc kết hợp các tùy chọn trên Meta. Không tự đăng thử.
