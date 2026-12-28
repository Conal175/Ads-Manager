# Kết nối tạo quảng cáo — trạng thái xây dựng

Chưa mở tạo quảng cáo thật trong ứng dụng. API `/api/launcher` vẫn từ chối `launch` và nút vẫn khóa. Chưa kiểm thử tạo campaign, ad set, creative hoặc ad với Meta thật; không suy ra quyền ghi từ việc đọc thành công.

Một bộ phận thử nghiệm phía máy chủ đã được thêm cho **một trường hợp hẹp**: bài viết có sẵn, mục tiêu traffic, một campaign, một ad set, một creative và một ad. Tạo campaign/ad set/ad đều yêu cầu `PAUSED`; ngân sách là số nguyên theo đơn vị nhỏ nhất của tiền tệ tài khoản, không tự giả định mọi tài khoản dùng VND. Đây không phải luồng tin nhắn, Drive hay video ID và không phải toàn bộ thiết lập như Ads Manager. Các trường bắt buộc, quyền dùng bài viết, version, eligibility, ngân sách, loại tài khoản và hành vi thực tế cần xác minh với Meta trước khi cho phép sử dụng.

Bộ phận này **chưa được kết nối vào API hoặc UI**, không thể tự gửi yêu cầu. Muốn mở thật cần: snapshot review bền vững có thời hạn, xác thực quyền tạo đối với tài khoản và Trang, xác nhận riêng, claim một lần, khóa chống gửi song song hoặc thử lại kết quả chưa rõ, ghi từng bước và ID trước khi đi tiếp, hiển thị tài sản đã tạo dở cùng hướng xử lý, kiểm thử tranh chấp và lỗi mạng, giới hạn dữ liệu/ngân sách đúng tiền tệ và kiểm thử thực tế do người dùng chủ động xác nhận. Khi không chắc kết quả phải dừng; không tự thử lại hoặc xóa các đối tượng đã tạo.
