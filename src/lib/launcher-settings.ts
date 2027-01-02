/** Draft fields. Only the supported subset is mapped in paused-plan. */
export const launcherFields = [
 {key:'structure',label:'structure',kind:'text'},
 {key:'targetLabel',label:'targetLabel',kind:'text'},
 {key:'ageLabel',label:'ageLabel',kind:'text'},
 {key:'regionLabel',label:'regionLabel',kind:'text'},
 {key:'enhancements',label:'Cải thiện nội dung',kind:'text'},
 {key:'imageHashes',label:'Ảnh đã chọn',kind:'text'},
 {key:'imageAccount',label:'Tài khoản chứa ảnh',kind:'text'},
 {key:'formId',label:'ID mẫu tức thì',kind:'text'},
 {key:'appId',label:'ID ứng dụng',kind:'text'},
 {key:'storeUrl',label:'URL cửa hàng',kind:'text'},
 {key:'deepLink',label:'Liên kết sâu',kind:'text'},
 {key:'frequencyDays',label:'Số ngày',kind:'text'},
 {key:'frequencyCount',label:'Số lần',kind:'text'},

 {key:'campaignMode',label:'Chiến dịch',kind:'select',options:[['','Chưa chọn'],['new','Tạo mới'],['existing','Dùng chiến dịch hiện có']]},
 {key:'campaignId',label:'ID chiến dịch hiện có',kind:'text'},
 {key:'campaignName',label:'Tên chiến dịch mong muốn (nếu khác tên tự động)',kind:'text'},
 {key:'specialCategories',label:'Danh mục quảng cáo đặc biệt cần khai báo',kind:'text',hint:'Ghi theo trường hợp thực tế; để trống không xác nhận là không thuộc danh mục đặc biệt.'},
 {key:'budgetLevel',label:'Cấp ngân sách dự kiến',kind:'select',options:[['','Chưa chọn'],['campaign','Chiến dịch (CBO)'],['adset','Nhóm quảng cáo (ABO)']]},
 {key:'budgetType',label:'Loại ngân sách dự kiến',kind:'select',options:[['','Chưa chọn'],['daily','Hàng ngày'],['lifetime','Trọn đời']]},
 {key:'budgetAmount',label:'Số tiền ngân sách dự kiến',kind:'text',hint:'Nhập số tiền dự kiến bằng VNĐ, không thêm dấu phân cách. Cần đối chiếu tiền tệ từng tài khoản.'},
 {key:'startTime',label:'Thời gian bắt đầu dự kiến',kind:'datetime-local'},
 {key:'endTime',label:'Thời gian kết thúc dự kiến',kind:'datetime-local'},
 {key:'timeZone',label:'Múi giờ áp dụng dự kiến',kind:'text',hint:'Ví dụ Asia/Ho_Chi_Minh; cần đối chiếu múi giờ tài khoản trên Meta.'},
 {key:'deliverySchedule',label:'Lịch phân phối / khung giờ mong muốn',kind:'textarea'},
 {key:'locations',label:'Địa điểm bao gồm',kind:'textarea'},
 {key:'excludedLocations',label:'Địa điểm loại trừ',kind:'textarea'},
 {key:'ageMin',label:'Độ tuổi tối thiểu',kind:'number'},
 {key:'ageMax',label:'Độ tuổi tối đa',kind:'number'},
 {key:'genders',label:'Giới tính',kind:'select',options:[['','Chưa chọn'],['all','Tất cả'],['women','Nữ'],['men','Nam'],['other','Khác / cần xác minh']]},
 {key:'languages',label:'Ngôn ngữ',kind:'text'},
 {key:'interests',label:'Sở thích / hành vi / nhân khẩu học',kind:'textarea'},
 {key:'includedAudiences',label:'Đối tượng tùy chỉnh hoặc tương tự được bao gồm',kind:'textarea'},
 {key:'excludedAudiences',label:'Đối tượng cần loại trừ',kind:'textarea'},
 {key:'placements',label:'Vị trí hiển thị mong muốn',kind:'textarea',hint:'Ví dụ Facebook Feed, Instagram Stories; cần kiểm tra hỗ trợ theo mục tiêu.'},
 {key:'placementMode',label:'Cách chọn vị trí',kind:'select',options:[['','Chưa chọn'],['automatic','Tự động'],['saved','Theo đối tượng đã lưu'],['manual','Thủ công']]},
 {key:'destinationType',label:'Điểm đến / nơi chuyển đổi',kind:'text'},
 {key:'metaVideoId',label:'ID video Meta',kind:'text'},
 {key:'videoAccount',label:'TKQC video',kind:'text'},
 {key:'destinationUrl',label:'Đường dẫn đích',kind:'url'},
 {key:'trackingUrl',label:'Tham số theo dõi URL',kind:'text'},
 {key:'pixelOrDatasetId',label:'Pixel / dataset ID',kind:'text'},
 {key:'conversionEvent',label:'Sự kiện chuyển đổi',kind:'select',options:[['','Chọn sự kiện'],['Purchase','Mua hàng'],['AddToCart','Thêm vào giỏ'],['InitiateCheckout','Bắt đầu thanh toán'],['ViewContent','Xem nội dung'],['Lead','Khách hàng tiềm năng'],['CompleteRegistration','Hoàn tất đăng ký']]},
 {key:'optimization',label:'Mục tiêu tối ưu hóa / cách tính phí',kind:'text'},
 {key:'bidStrategy',label:'Chiến lược giá thầu',kind:'text'},
 {key:'bidAmount',label:'Giới hạn giá thầu / chi phí mục tiêu',kind:'text'},
 {key:'instagramId',label:'Tài khoản Instagram / danh tính khác',kind:'text'},
 {key:'creativeFormat',label:'Định dạng nội dung dự kiến',kind:'text'},
 {key:'description',label:'Mô tả bổ sung',kind:'textarea'},
 {key:'buyingType',label:'Cách mua dự kiến',kind:'text'},
 {key:'messagingChannel',label:'Ứng dụng nhận tin nhắn dự kiến',kind:'text'},
 {key:'otherDestination',label:'Nơi chuyển đổi khác dự kiến',kind:'text'},
 {key:'creativeNotes',label:'Ghi chú nội dung / hình thu nhỏ / văn bản thay thế',kind:'textarea'},
 {key:'adsetName',label:'Tên nhóm quảng cáo',kind:'text'},
 {key:'adName',label:'Tên quảng cáo',kind:'text'},
 {key:'devices',label:'Thiết bị',kind:'text'},
 {key:'attribution',label:'Cửa sổ phân bổ',kind:'text'},
 {key:'spendingLimit',label:'Giới hạn chi tiêu dự kiến (VNĐ)',kind:'number'},
 {key:'groupPeriod',label:'Kỳ ngân sách nhóm',kind:'select',options:[['','Hàng ngày'],['lifetime','Trọn đời']]},
 {key:'groupTotal',label:'Ngân sách trọn đời / nhóm (VNĐ)',kind:'text'},
] as const;
export type LauncherSettingKey=typeof launcherFields[number]['key'];
export type LauncherSettings=Record<LauncherSettingKey,string> & {campaignAccountId:string;utmMode?:'manual'|'auto'|'off'};
export function emptyLauncherSettings():LauncherSettings {return {...Object.fromEntries(launcherFields.map(f=>[f.key,''])),campaignAccountId:''} as LauncherSettings;}
export function restoreLauncherSettings(value:unknown):LauncherSettings {
 const result=emptyLauncherSettings();
 if(!value || typeof value!=='object'||Array.isArray(value))return result;
 const input=value as Record<string,unknown>;
 if(input.utmMode==='manual'||input.utmMode==='off'||input.utmMode==='auto')result.utmMode=input.utmMode;
 if(typeof input.campaignAccountId==='string')result.campaignAccountId=input.campaignAccountId;
 for(const field of launcherFields){const v=input[field.key];if(typeof v==='string')result[field.key]=v;}
 return result;
}
