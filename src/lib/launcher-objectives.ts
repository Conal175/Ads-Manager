/** Draft values are not sent to Meta. Legacy choices must remain identifiable. */
export const metaObjectives = [
 ['OUTCOME_AWARENESS','Mức độ nhận biết'],
 ['OUTCOME_TRAFFIC','Lưu lượng truy cập'],
 ['OUTCOME_ENGAGEMENT','Lượt tương tác'],
 ['OUTCOME_LEADS','Khách hàng tiềm năng'],
 ['OUTCOME_APP_PROMOTION','Quảng cáo ứng dụng'],
 ['OUTCOME_SALES','Doanh số'],
] as const;
export type LauncherObjective = typeof metaObjectives[number][0] | 'MESSAGES' | 'CONVERSIONS' | 'TRAFFIC';
export function restoreObjective(value:unknown):LauncherObjective {
 if (typeof value === 'string' && (metaObjectives.some(([id])=>id===value) || ['MESSAGES','CONVERSIONS','TRAFFIC'].includes(value))) return value as LauncherObjective;
 return 'MESSAGES';
}

/** Examples for draft guidance only: not a Meta compatibility matrix. */
const destinationLabels: Record<string,string> = {
 messaging:'Ứng dụng nhắn tin', website:'Website', app:'Ứng dụng', instant_form:'Biểu mẫu tức thì', on_ad:'Trên quảng cáo', other:'Khác / cần xác minh',
};
const destinationExamples: Record<LauncherObjective, string[]> = {
 OUTCOME_AWARENESS:['on_ad'], OUTCOME_TRAFFIC:['website','app','messaging'],
 OUTCOME_ENGAGEMENT:['messaging','on_ad','website','app'], OUTCOME_LEADS:['instant_form','website','messaging'],
 OUTCOME_APP_PROMOTION:['app'], OUTCOME_SALES:['website','app','messaging'],
 MESSAGES:['messaging'], CONVERSIONS:['website','app','messaging'], TRAFFIC:['website','app','messaging'],
};
export const objectiveDescriptions: Record<LauncherObjective,string> = {
 OUTCOME_AWARENESS:'Tiếp cận hoặc tăng mức độ ghi nhớ thương hiệu.',
 OUTCOME_TRAFFIC:'Đưa người quan tâm đến một điểm đến.',
 OUTCOME_ENGAGEMENT:'Khuyến khích tương tác hoặc bắt đầu cuộc trò chuyện.',
 OUTCOME_LEADS:'Thu thập thông tin khách hàng tiềm năng.',
 OUTCOME_APP_PROMOTION:'Khuyến khích cài đặt hoặc sử dụng ứng dụng.',
 OUTCOME_SALES:'Tìm người có khả năng thực hiện hành động mua hàng.',
 MESSAGES:'Mục tiêu cũ trong nháp; hãy chọn lại mục tiêu Meta.',
 CONVERSIONS:'Mục tiêu cũ trong nháp; hãy chọn lại mục tiêu Meta.',
 TRAFFIC:'Mục tiêu cũ trong nháp; hãy chọn lại mục tiêu Meta.',
};
export function draftDestinationOptions(objective:LauncherObjective) {
 return [...destinationExamples[objective], 'other'].map(value=>({value,label:destinationLabels[value]}));
}
export function draftDestinationLabel(value:string) {return destinationLabels[value] || value;}
