export function mediaAiReadiness(model:string,key:string){
 if(!/^gemini-[A-Za-z0-9.-]+$/.test(model))return {ready:false,reason:'Chọn một model Gemini hỗ trợ ảnh/video trong Cài đặt & kết nối.'};
 if(!key.trim())return {ready:false,reason:'Chưa có API key Gemini. Cấu hình trong Cài đặt & kết nối.'};
 return {ready:true,model,reason:'Đã có cấu hình. Chưa xác minh quyền hoặc khả năng phân tích file với Gemini.'};
}
