# Nghiên cứu thao tác và quy định tạo chiến dịch Meta

Ngày rà soát: 21/11/2026. Phạm vi: Ads Manager và Marketing API phục vụ trang tạo quảng cáo của ứng dụng. Đây là tổng hợp các nhánh chính và điều kiện cần kiểm tra, **không phải danh mục bảo đảm đầy đủ mọi chính sách, thị trường, cấu hình, phiên bản hay giao diện tài khoản**. Tài liệu Meta có trang cũ và khác nhau theo phiên bản; khi triển khai cần kiểm tra lại phiên bản API thực dùng, tài khoản, quốc gia và phản hồi thực tế. Chưa thao tác trực tiếp trên Ads Manager của người dùng, chưa tạo hay gửi quảng cáo thật.

## 1. Những khái niệm cần phân biệt

- Cấu trúc: tài khoản quảng cáo → chiến dịch → một hoặc nhiều nhóm → một hoặc nhiều quảng cáo. Creative là tài sản cấu hình nội dung được quảng cáo tham chiếu trong API.
- Mục tiêu chiến dịch là kết quả kinh doanh tổng quát; nơi chuyển đổi là nơi hành động diễn ra; mục tiêu hiệu quả là kết quả nhóm tối ưu. CTA/đích ở cấp quảng cáo phải tương thích các lựa chọn trước.
- Dữ liệu nháp của ứng dụng không phải nháp trên Ads Manager; lưu nháp, API tạo đối tượng PAUSED, gửi xét duyệt và bật chạy là các hành động khác nhau.
- Các trường hiển thị thay đổi theo tài khoản, vị trí, mục tiêu, Advantage+, tài sản, thị trường và thời điểm. Không coi thông tin trống là đã chọn giá trị mặc định của Meta.

Nguồn: https://www.facebook.com/business/help/621956575422138 ; https://www.facebook.com/business/help/1438417719786914 ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-creative

## 2. Quy trình Ads Manager theo thứ tự

### Trước khi tạo
1. Chọn đúng tài khoản; kiểm tra trạng thái, quyền, phương thức thanh toán, giới hạn chi, tiền tệ và múi giờ. Kiểm tra quyền dùng Page, Instagram, pixel/dataset, app, catalog, số WhatsApp hoặc biểu mẫu nếu luồng yêu cầu.
2. Vào Chiến dịch → Tạo. Có thể tạo mới hoặc chọn chiến dịch/nhóm đã có, tùy điều kiện. Không giả định quyền trên tài khoản đồng nghĩa quyền trên mọi tài sản.

### Chiến dịch
3. Chọn cách mua được tài khoản hỗ trợ, thường là Đấu giá; chọn một mục tiêu: Mức độ nhận biết, Lưu lượng truy cập, Lượt tương tác, Khách hàng tiềm năng, Quảng cáo ứng dụng hoặc Doanh số. API hiện đại có các giá trị OUTCOME_AWARENESS, OUTCOME_TRAFFIC, OUTCOME_ENGAGEMENT, OUTCOME_LEADS, OUTCOME_APP_PROMOTION, OUTCOME_SALES.
4. Chọn thiết lập đề xuất/thủ công khi Meta hiển thị, tên chiến dịch, danh mục đặc biệt thực tế, quốc gia liên quan nếu cần, và các lựa chọn Advantage+, catalog hoặc A/B test khi phù hợp. Sản phẩm và tài khoản có thể có những lựa chọn khác.
5. Chọn ngân sách ở chiến dịch hoặc nhóm; ngân sách ngày hay trọn đời; chiến lược giá thầu và giới hạn chi nếu có. Ngân sách chiến dịch phân phối giữa các nhóm, không bảo đảm chia đều.

### Nhóm quảng cáo
6. Tên nhóm; nơi chuyển đổi/đích nhận kết quả; chọn Page, app nhắn tin, website, app, biểu mẫu hoặc tài sản khác theo nhánh.
7. Chọn mục tiêu hiệu quả và sự kiện chuyển đổi; chọn pixel/dataset, app, Page hoặc promoted object khi cấu hình yêu cầu. Kiểm tra liên kết, quyền, điều kiện và dữ liệu sự kiện.
8. Ngân sách nhóm nếu không đặt ở chiến dịch; lịch bắt đầu/kết thúc, múi giờ, khung giờ nếu có; kiểm tra chiến lược giá thầu/chi phí, cách tính phí, phân bổ và điều kiện ràng buộc.
9. Chọn hoặc xây dựng đối tượng: địa điểm, độ tuổi, giới tính, ngôn ngữ, nhắm mục tiêu chi tiết, đối tượng đã lưu/tùy chỉnh/tương tự hoặc loại trừ nếu cấu hình/tài khoản cho phép. Phân biệt điều kiện bắt buộc và đề xuất/khả năng mở rộng Advantage+.
10. Chọn vị trí Advantage+ hoặc thủ công nếu có; thiết bị, nền tảng, brand safety/inventory, danh sách chặn và thiết lập bổ sung khi phù hợp. Định dạng, vị trí và mục tiêu phụ thuộc lẫn nhau.

### Quảng cáo
11. Tên quảng cáo; danh tính Page và Instagram nếu sử dụng; quảng cáo đối tác/nhãn hợp tác nếu có quyền và phù hợp.
12. Chọn tạo nội dung mới hoặc sử dụng bài đăng có sẵn. Nội dung mới có thể dùng ảnh/video, carousel, collection và định dạng khác tùy cấu hình; chọn tài sản, nội dung chính, tiêu đề, mô tả, CTA, link, đích hoặc mẫu tin nhắn/biểu mẫu theo luồng.
13. Kiểm tra các lựa chọn nội dung tự động/Advantage+ creative, điều chỉnh nội dung theo vị trí, theo dõi URL và nguồn dữ liệu nếu có; xem trước theo các vị trí Meta cung cấp.
14. Xem lại toàn bộ; lưu nháp hoặc đăng. Sau khi đăng kiểm tra cột Phân phối ở từng cấp: xử lý, xét duyệt, đang chạy, bị từ chối, tạm dừng, hẹn giờ hoặc lỗi. Meta có thể xét duyệt lại.

Nguồn: https://www.facebook.com/business/help/351253434981419 ; https://en-gb.facebook.com/business/help/2829711350595695 ; https://www.facebook.com/business/help/650774041651557?locale=en_GB ; https://www.facebook.com/business/help/728466334381303

## 3. Mục tiêu và các nhánh quan trọng

| Mục tiêu | Ví dụ kết quả/nhánh cần xét, không phải danh sách đầy đủ |
| --- | --- |
| Nhận biết | Tiếp cận, lượt hiển thị, ghi nhớ hoặc lượt xem video tùy tính năng. |
| Lưu lượng | Đưa người xem đến website, app, nơi nhắn tin hoặc đích khác được Meta hỗ trợ; phân biệt nhấp liên kết và xem trang đích. |
| Tương tác | Tin nhắn, tương tác bài viết, video và các loại tương tác khác tùy nơi chuyển đổi. |
| Khách hàng tiềm năng | Biểu mẫu tức thì, website, cuộc gọi hoặc tin nhắn tùy tài khoản. Có thể cần mẫu biểu, quyền Page và điều khoản liên quan. |
| Quảng cáo ứng dụng | Cài đặt hoặc hành động trong app; cần tài sản app, cửa hàng, hệ điều hành và thiết lập đo lường phù hợp. Các chiến dịch Advantage+ app có hạn chế nhắm mục tiêu/vị trí riêng. |
| Doanh số | Mua hàng hoặc hành động chuyển đổi; website/app/tin nhắn/catalog tùy nhánh, có thể cần pixel, sự kiện hoặc catalog. |

Không ánh xạ nháp cũ `MESSAGES` hoặc `CONVERSIONS` sang một mục tiêu mới duy nhất. Ví dụ tài liệu Meta liệt kê tin nhắn có thể kết hợp Traffic, Engagement, Leads hoặc Sales với nơi chuyển đổi khác nhau; API cho từng kênh còn có danh sách riêng. Danh sách UI không chứng minh tổ hợp tương ứng có thể tạo bằng phiên bản API, token, tài sản và post cụ thể.

Nguồn: https://www.facebook.com/business/help/1438417719786914 ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-whatsapp ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-instagram ; https://en-gb.facebook.com/business/help/2755245231412782

## 4. Ngân sách, đối tượng và phân phối

- Ngân sách ngày là mức trung bình, không là trần tuyệt đối cho từng ngày. Ngân sách trọn đời là giới hạn cho thời gian chạy. Chi tiết điều tiết, thay đổi ngân sách và giới hạn chi cần kiểm tra tài liệu và tài khoản hiện hành; không áp một tỷ lệ quá chi cố định từ tài liệu cũ.
- Mức tối thiểu phụ thuộc loại ngân sách, tiền tệ, cách mua, lịch, tối ưu, loại hình kinh doanh và giá thầu. Không kết luận 50.000đ là mức tối thiểu chung. Khuyến nghị không đồng nghĩa bắt buộc.
- Kiểm tra tài khoản dùng loại tiền nào trước khi chuyển đơn vị; không giả định mọi tài khoản đều là VNĐ hay mỗi loại tiền có cùng số chữ số thập phân. Lịch theo múi giờ tài khoản phải hiển thị rõ.
- Một số chế độ Advantage+ xem một phần lựa chọn đối tượng là gợi ý để mở rộng; cần phân biệt với audience controls và điều kiện bắt buộc. Hạn chế đặc biệt/trẻ vị thành niên khác theo vùng. Không khẳng định tất cả tùy chọn loại trừ hay tuổi/giới đều luôn có.
- Saved audience, custom audience và lookalike là những loại khác nhau. Việc đọc/chọn qua API cần kiểm tra endpoint, quyền, khả năng áp dụng và phân trang; không tự sửa hay tạo đối tượng Meta.

Nguồn: https://en-gb.facebook.com/business/help/214319341922580 ; https://en-gb.facebook.com/business/help/203183363050448 ; https://www.facebook.com/business/help/153514848493595?id=629338044106215 ; https://en-gb.facebook.com/business/help/2220749868045706

## 5. Chính sách quảng cáo và danh mục đặc biệt

- Nội dung trả phí phải tuân thủ Community Standards, Advertising Standards, chính sách sản phẩm liên quan và pháp luật áp dụng. Meta có thể xét văn bản, video/ảnh, nhắm mục tiêu và cả website/app đích. Tài khoản, Page hoặc doanh nghiệp cũng có thể bị hạn chế; được duyệt trước đó không bảo đảm mãi được duyệt.
- Nhóm quảng cáo đặc biệt cần được khai báo chính xác khi áp dụng; tài liệu Meta nêu ví dụ tín dụng, việc làm, nhà ở và vấn đề xã hội/bầu cử/chính trị. Tên và phạm vi hiện hành cần tra lại theo thị trường và phiên bản API; điều kiện địa lý, đối tượng, xác minh và disclaimer có thể khác nhau.
- Không khẳng định hoặc ngụ ý biết thuộc tính cá nhân nhạy cảm của người xem, ví dụ tình trạng sức khỏe hay tài chính. Không dùng hành vi thương mại lừa đảo, mạo danh hoặc hứa hẹn gây hiểu lầm.
- Một số ngành/sản phẩm bị cấm hoặc có hạn chế, cấp phép, độ tuổi, thị trường hoặc chấp thuận trước. Tra cứu chính sách chuyên ngành theo sản phẩm thực tế; không dùng checklist chung để kết luận nội dung sẽ được duyệt.
- Quảng cáo vấn đề xã hội/bầu cử/chính trị có thể yêu cầu xác minh danh tính, quyền và disclaimer; hạn chế tùy quốc gia. Không tự khai báo thay người dùng.
- Meta nói phần lớn quảng cáo được xét trong khoảng 24 giờ, song có thể lâu hơn và có thể bị xét lại; người dùng có thể xem lý do/yêu cầu xem xét khi đủ điều kiện.

Nguồn: https://www.facebook.com/business/help/505720160452817 ; https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/ ; https://transparency.meta.com/policies/community-standards/prohibited-commercial-practices/ ; https://en-gb.facebook.com/business/help/544219649587656 ; https://www.facebook.com/business/help/204798856225114?id=649869995454285

## 6. Ba nguồn nội dung và những điểm chưa được phép suy diễn

### Video Drive
- Đọc đúng file được chọn và kiểm tra quyền truy cập, kích thước/định dạng theo chính sách ứng dụng và theo API/vị trí thực tế; Drive ID không phải Meta video ID.
- Khi đã có chấp thuận tạo thật, cần phương thức upload phù hợp API, ghi nhận ID, theo dõi xử lý/encoding và trạng thái lỗi trước khi dùng creative. Không coi upload thành công là quảng cáo đã tạo hay được duyệt. Giới hạn 100 MB hiện là quy ước của ứng dụng, không khẳng định là giới hạn Meta chung.

### Post ID
- Meta hướng dẫn chọn bài đã xuất bản và lấy ID từ danh sách bài viết thay vì mặc định sao chép từ URL. Kiểm tra quyền Page, tài khoản, định dạng, mục tiêu, CTA, đích và trạng thái bài.
- Meta nêu một số bài đang dùng trong quảng cáo đã đăng không thể sửa CTA như thông thường. Không tự sửa hoặc xóa bài/quảng cáo cũ để khắc phục.
- Tài liệu cụ thể về click-to-Messenger nêu **creative dùng object_story_id không được hỗ trợ trong luồng API được mô tả**. Đây là cảnh báo cho nhánh đó, không chứng minh mọi quảng cáo Messenger bằng mọi dạng bài cũ đều không hỗ trợ. Cần đối chiếu version và kiểm thử trước khi mở nhánh Post ID + tin nhắn.

### Video Meta có sẵn
- Xác minh video ID thuộc hoặc được sử dụng bởi đúng tài khoản, trạng thái xử lý, quyền, thumbnail và tính tương thích creative. ID video khác Post ID; không tự coi hai nguồn là một.

Nguồn: https://en-gb.facebook.com/business/help/374756690038600 ; https://en-gb.facebook.com/business/help/170741668098903 ; https://developers.facebook.com/documentation/business-messaging/messenger-platform/ads.md ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/guides/videoads

## 7. Marketing API, quyền và an toàn

- Kiểm tra API version app thực dùng, vòng đời phiên bản, quyền và access tier, quyền tài khoản/tài sản, token hợp lệ; `ads_management` là quyền quản lý ads, nhưng Page và các nhánh có thể cần quyền/task bổ sung. App Review, business verification và cấp quyền áp dụng tùy ai dùng app và tài sản nào. Không ghi token vào log hoặc nháp.
- Luồng cơ bản là tạo campaign → ad set → creative → ad; có thể cần tải media, tạo hoặc chọn form/tài sản trước đó. Mỗi endpoint có yêu cầu và kết hợp khác nhau; tài liệu ví dụ không phải hợp đồng chung cho mọi objective.
- Gửi `PAUSED` rõ ràng cho các đối tượng có trạng thái, kiểm tra effective status theo cấp cha; không coi PAUSED là bản nháp Ads Manager và không tự chuyển ACTIVE. Meta có thể đã lưu đối tượng dù các bước sau lỗi.
- Trước thao tác ghi thật: hiển thị tài khoản, Page, nguồn và nội dung, mục tiêu, ngân sách/tiền tệ, lịch/múi giờ, đối tượng, vị trí, danh mục, trạng thái sẽ tạo; yêu cầu xác nhận riêng. Lưu nhật ký từng bước/ID; nếu timeout hay kết quả không rõ phải dừng, đối chiếu Meta trước khi quyết định thao tác tiếp; không tự retry hoặc tự xóa dữ liệu Meta.
- Xác minh phản hồi, lưu trạng thái từng bước và đọc lại các ID đã tạo; phân biệt từ chối, chưa biết, hết hạn, đang xử lý và thành công. Không cam kết giao dịch nguyên tử hoặc tự khôi phục.

Nguồn: https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started/authorization ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/guides/lead-ads/create.md ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign-group

## 8. Đối chiếu ứng dụng và việc cần làm trước khi mở tạo thật

Đã có màn hình nháp ba nguồn và lựa chọn sáu mục tiêu, cách mua dự kiến, nơi chuyển đổi, mục tiêu hiệu quả; thông tin chi tiết hiện chủ yếu là dữ liệu lập kế hoạch. Các lựa chọn đó **chưa được xác nhận tương thích với Meta**, chưa có danh mục điều kiện đầy đủ theo nhánh. Mục tiêu cũ được giữ để người dùng chọn lại; không tự ánh xạ. Tạo thật vẫn khóa.

Cần tiếp tục:
1. Xác định từng tổ hợp ưu tiên: mục tiêu + nơi chuyển đổi + mục tiêu hiệu quả + nguồn + vị trí + tài sản; xây bảng được hỗ trợ/không hỗ trợ/chưa xác minh theo API version.
2. Chuyển trường tự do thành lựa chọn có dữ liệu/ID thực khi API và quyền hỗ trợ; kiểm tra danh mục đặc biệt theo version; không ẩn lỗi bằng mặc định.
3. Hỗ trợ đầy đủ và kiểm tra ngân sách đúng cấp, loại, tiền tệ và lịch; đặc biệt ngân sách trọn đời cấp nhóm hiện chưa có trong biểu mẫu chính.
4. Đọc và chọn đối tượng từ Meta theo từng loại nếu quyền/API cho phép, kèm nguồn, thời gian cập nhật và cảnh báo dữ liệu cũ.
5. Hoàn thiện preview, xác nhận, xử lý tạo PAUSED theo từng bước, trạng thái không rõ và đối chiếu ID. Không mở ba nguồn chỉ vì UI có đủ tên trường.
6. Kiểm thử giả lập từ chối/timeout/trùng thao tác; sau đó kiểm thử tài khoản có quyền, chỉ theo xác nhận riêng và đối chiếu Ads Manager. Không tự bật chạy.

Những điều chưa kiểm chứng: chính xác các màn hình tài khoản người dùng; tổ hợp Post ID + tin nhắn và mọi CTA/placement; quyền tài khoản và tài sản thực tế; các giới hạn và chính sách tại thời điểm gửi; toàn bộ tính năng Meta và hỗ trợ API cho chúng.

## 9. Nghiên cứu sâu bổ sung — phiên bản, tin nhắn và điều kiện triển khai

### 9.1 Cảnh báo quan trọng về phiên bản đang ghi trong mã

- Một số chức năng Marketing API trong mã dùng `META_GRAPH_API_VERSION` nếu cấu hình, nếu không thì mặc định `v24.0`: gồm dữ liệu nguồn launcher, báo cáo Meta và quản lý quảng cáo. `src/services/meta-graph.ts` còn khai báo `v21.0`, phục vụ kiểm tra kết nối và có thể các thao tác khác dùng service này. Đây là kết luận từ **mã trong workspace**, không khẳng định phiên bản cấu hình hoặc hành vi đang dùng thực tế trên production.
- Changelog Marketing API hiện liệt kê v24.0 hết thời hạn ngày **10/11/2026**, còn trang lịch sử phiên bản khác của Meta liệt kê **06/10/2026**. Cả hai ngày đều đã qua tại thời điểm rà soát 21/11/2026, nhưng tài liệu bất nhất; cần kiểm tra app dashboard, header/response thực tế và thông báo nâng phiên bản. Không suy ra dịch vụ chắc chắn đã hỏng hay version hiệu lực tự động là phiên bản nào. Lịch Graph API chung không đồng nghĩa lịch Marketing API.
- Chưa nên đổi một chuỗi version toàn cục rồi triển khai: Pages API, Marketing API, bài đăng, báo cáo, snapshot, quản lý bật/tắt, permissions và cách trả trường có thể khác. Lập danh mục endpoint → version → chức năng → dữ liệu/field → test mock và thử đọc thật an toàn trước khi nâng; các thao tác ghi tiếp tục cần xác nhận riêng.
- Meta mô tả thay đổi đối với Advantage+ Shopping/App từ v25.0; không xây luồng mới dựa duy nhất vào ví dụ cũ `smart_promotion_type` mà không kiểm tra changelog theo version hiện hành.

Nguồn: https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog/versions ; https://developers.facebook.com/docs/graph-api/guides/versioning ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/advantage-shopping-campaigns

### 9.2 Tổ hợp quảng cáo nhắn tin theo từng kênh

| Kênh | Tài liệu Meta nêu | Các trường hợp cần phân biệt trước triển khai |
| --- | --- | --- |
| Instagram Direct | Ví dụ hướng dẫn hỗ trợ Engagement, Sales, Traffic; ad set có `destination_type=INSTAGRAM_DIRECT`, mục tiêu tối ưu tùy objective, `promoted_object.page_id`; creative có Page và danh tính Instagram. | Quyền liên kết Instagram, creative/CTA, video hoặc post có sẵn và version; không coi một CTA duy nhất đúng cho mọi kênh. |
| WhatsApp | Ví dụ hỗ trợ Engagement, Leads, Sales, Traffic; danh sách optimization khác theo objective; cần Page và số WhatsApp liên kết theo hướng dẫn. | Một số biến thể như call prompt có điều kiện riêng; kiểm tra trạng thái liên kết và quyền. |
| Messenger | Tài liệu Messenger Platform mô tả Page, destination, promoted object và các dạng content/mẫu. | Phân biệt hội thoại thông thường, lead/chat form và subscribe; mỗi biến thể có điều kiện riêng. |
| Nhiều điểm đến | Tài liệu hướng dẫn một nhánh `CONVERSATIONS` và `asset_feed_spec` cho các điểm đến; một số giới hạn đặc biệt được ghi riêng. | Chỉ hỗ trợ nếu có tài sản/quyền và test đúng version; không mặc định thay một đích thành nhiều đích. |

**Đính chính/bổ sung quan trọng về Post ID và Messenger:** chính tài liệu Messenger Platform vừa ghi ở mục limitations rằng `object_story_id` không được hỗ trợ, vừa có các ví dụ `object_story_id` ở phần khác; tài liệu Marketing API click-to-Messenger cũng có ví dụ post ID. Đây là bằng chứng **mâu thuẫn trong tài liệu**, không đủ để kết luận cấm tuyệt đối hay được hỗ trợ tuyệt đối. Cần đối chiếu biến thể, tài sản, tính năng, version và thử nghiệm an toàn trước khi mở tính năng. Không khẳng định Messenger bắt buộc luôn chỉ dùng `SEND_MESSAGE`: các ví dụ API dùng CTA khác nhau.

Nguồn: https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-instagram ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-whatsapp ; https://developers.facebook.com/documentation/business-messaging/messenger-platform/ads ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-messenger ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/ad-creative/messaging-ads/click-to-multidestination

### 9.3 Đối tượng từ tài khoản Meta

- Tham chiếu Ad Account liệt kê các edge `saved_audiences` và `customaudiences`; lookalike có thể được thể hiện trong mô hình custom audience. Đây là bằng chứng có điểm bắt đầu để nghiên cứu chức năng **đọc**, không bảo đảm token/app/tài khoản thực tế đọc được tất cả trường hay áp dụng lại được nguyên bản.
- Đối tượng lưu theo bộ điều kiện khác đối tượng tùy chỉnh; nhìn thấy tên/ID không chứng minh có quyền dùng hoặc trạng thái đủ điều kiện. Cần phân biệt loại, tài khoản sở hữu/được chia sẻ, trạng thái `delivery_status` nếu quyền cho phép, ngày làm mới, thiếu trang và lỗi quyền. Không tự tạo/sửa/xóa đối tượng hoặc tải danh sách khách hàng.
- Custom Audiences có điều khoản sử dụng; một số nguồn có thể bị hạn chế sử dụng hoặc cần được tạo trong giao diện Meta. Tài liệu Meta cảnh báo audience có tên/nội dung gợi ý tình trạng sức khỏe/tài chính nhạy cảm có thể bị gắn cờ; không tự phân loại thay Meta hay hiển thị cảnh báo thành bảo đảm hợp lệ.

Nguồn: https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/custom-audience ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/custom-audience-terms-of-service

### 9.4 Kiểm tra trước bằng Meta và giới hạn của nó

- Tham chiếu campaign có `execution_options=validate_only`: trong phạm vi endpoint hỗ trợ, Meta chạy kiểm tra trường mà không thực hiện mutation. Có thể nghiên cứu tích hợp nút kiểm tra riêng sau khi xác minh endpoint/version; không khẳng định mọi bước hỗ trợ hoặc có thể kiểm tra toàn bộ chuỗi khi chưa tồn tại ID cha/creative/video thực.
- Kết quả validate không đồng nghĩa quyền sẽ còn hiệu lực tại lúc tạo, quảng cáo chắc chắn được duyệt hoặc sẽ phân phối. Meta nêu `synchronous_ad_review` không phải quyết định duyệt cuối cùng. Phân biệt kiểm tra nội bộ hiện có với kết quả Meta thực sự trả về.
- Tạo ad với `PAUSED` vẫn là tạo dữ liệu thật, không phải chỉ kiểm tra hoặc lưu nháp. Meta mô tả ad mới có thể đi qua xét duyệt; PAUSED là biện pháp tránh chạy ngoài ý muốn, không phải khẳng định sẽ không có xử lý hay xét duyệt.

Nguồn: https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign-group ; https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/adgroup

### 9.5 Đối chiếu phần mềm hiện tại và thứ tự ưu tiên

1. **Phiên bản**: kiểm tra production thực tế và lập test nâng version trước khi nối tạo thật; không thay đổi ngay các route đang hoạt động.
2. **Quy tắc CTA cũ:** preflight hiện vẫn áp cứng điều kiện `MESSAGES` cũ và `SEND_MESSAGE`, không phù hợp để xác minh tổng quát mọi nhánh tin nhắn. Các mục tiêu mới chưa có bộ kiểm tra tổ hợp API đầy đủ; coi đây là cảnh báo nội bộ cũ, không phải sự thật chung của Meta.
3. **Bộ tạo thử nghiệm Post ID traffic:** chỉ là mã hẹp, dựng campaign/adset/creative/ad PAUSED; chưa nối API/UI, không chứng minh tổ hợp bài, Page, đích, tiền tệ, target, ngân sách và account sẽ được Meta chấp nhận.
4. **Đối tượng:** triển khai đọc/chọn saved/custom/lookalike dựa trên quyền và scope thực tế, không tự ghi; giữ nguyên bản cũ khi tải lỗi/thiếu và cho người dùng chủ động làm mới.
5. **Nhân bản:** Meta có `/copies`, `status_option=PAUSED` và `deep_copy`; tài liệu nêu giới hạn con đối với đồng bộ/bất đồng bộ, nhưng cần xác minh version và phạm vi. Phải đọc đủ nguồn, đối chiếu quyền/lịch và review trước khi sao; không coi nháp sao của ứng dụng là sao Meta thật.
6. **Xác nhận:** phải cho xem nội dung, tài khoản, nguồn, phân cấp, ngân sách và tất cả thay đổi; ghi ID từng bước và dừng khi không chắc. Kiểm thử giả lập trước, sau đó chỉ thử dữ liệu thực khi người dùng xác nhận riêng.

Nguồn nhân bản: https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign-group/copies.md
