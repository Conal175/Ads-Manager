# Lộ trình bổ sung chức năng đăng bài fanpage

Phạm vi: một Trang, đăng ngay hoặc hẹn giờ và nhiều bài riêng. Chỉ quản trị viên được gửi; phải xem lại đúng nội dung, media và thời gian, xác nhận riêng trước khi gửi. Không tự đăng, sửa hay xóa khi phát triển hoặc kiểm thử.

## Đã có
- Bài văn bản hoặc một ảnh JPEG/PNG đến 3 MB; một MP4 từ Drive dưới 100 MB hoặc từ thiết bị đến 3 MB. Nháp chỉ lưu văn bản, không lưu media hay giờ.
- Lên lịch tối đa 5 bài riêng, xem lại và xác nhận, gửi tuần tự; dừng khi có lỗi hoặc kết quả không rõ, không tự gửi lại. Bài ảnh đăng ngay đã được người dùng xác nhận thành công; video và lịch chưa xác nhận thực tế.
- Chèn emoji/hashtag dưới dạng văn bản và đếm số ký tự. Đây không phải là cảm xúc/gắn thẻ do Meta hỗ trợ.

## Cần xây dựng tiếp, chưa khả dụng
1. **Nhiều ảnh trong một bài**: cho phép chọn, bỏ, sắp xếp; lưu bản xem lại bền vững có giới hạn tổng kích thước; xem lại toàn bộ ảnh. Sau xác nhận, tải ảnh chưa xuất bản rồi tạo một bài gắn các ảnh. Lưu tiến độ và phân biệt đã tải tạm, đã gửi, bị từ chối và không rõ kết quả; không tự retry hoặc tự xóa tài sản Meta. Lịch cần kiểm tra cờ ảnh tạm và hỗ trợ API thực tế. Không cam kết kết hợp ảnh/video hoặc nhiều video khi chưa được Meta xác nhận.
2. **Tùy chọn bài đăng**: liên kết, vị trí, cảm xúc, gắn thẻ, CTA và các loại khác phải xác minh từng endpoint, phiên bản Graph và quyền; không tạo nút trông như hoạt động nhưng bị bỏ qua. Đối với link cần làm rõ tương tác media, xem lại chính xác và đăng/hẹn giờ. Emoji trong văn bản không tương đương cảm xúc của Meta.
3. **Quản lý bài hiện có**: đọc trạng thái và lịch; xem lại trước khi sửa nội dung/hủy lịch/xóa với xác nhận riêng, ghi trạng thái bền vững và không tự retry khi không rõ kết quả. Meta nêu app chỉ sửa được bài do chính app tạo; từng loại bài và quyền xóa cần kiểm tra thực tế. Không giả định mọi bài cũ đều sửa được. Không thao tác thật khi thử nghiệm.
4. **Xác minh thực tế có kiểm soát**: chạy unit, mock API, migration, kiểm thử cạnh tranh và trình duyệt; chỉ người dùng tự xác nhận đăng/sửa/xóa thử trên Trang sau khi hiểu nội dung và rủi ro. Kiểm tra quyền, giới hạn, hẹn giờ, timeout và kết quả Meta thực tế theo từng loại.

Nguồn đối chiếu: Meta Pages Posts https://developers.facebook.com/documentation/pages-api/posts và Page Photos https://developers.facebook.com/docs/graph-api/reference/page/photos . Tài liệu có thể khác nhau theo phiên bản; triển khai phải kiểm tra phiên bản cấu hình của ứng dụng, quyền Trang và phản hồi thực tế.

## Tiến độ kỹ thuật — chưa mở tính năng trên web
- Đã có nguyên mẫu gửi 2–4 ảnh (tổng tối đa 3 MB theo giới hạn ứng dụng) qua ảnh chưa xuất bản rồi một bài feed; kiểm thử giả lập thứ tự và dừng khi kết quả không rõ. Chưa nối giao diện, lưu bản xem lại, claim một lần hoặc API thực tế; chưa được dùng để đăng.
- Đã có nguyên mẫu lệnh sửa văn bản/xóa, kiểm tra định dạng ID Trang và không tự retry; chưa có xác minh quyền sở hữu bài, API, bản xem lại/claim hoặc giao diện. Chưa được dùng để sửa/xóa thật.
- Cần triển khai các lớp an toàn còn thiếu trước khi bật, không chỉ nối trực tiếp các nguyên mẫu vào nút bấm. Cần xác minh behavior Graph API và quyền ở môi trường thực tế.
