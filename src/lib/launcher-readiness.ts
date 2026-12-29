import type {LauncherSettings} from './launcher-settings';
export type DraftIssue={field:keyof LauncherSettings;message:string};
/** Checks obvious contradictions in planning data only. It is not a Meta validator. */
export function checkLauncherDraft(s:LauncherSettings):DraftIssue[]{
 const issues:DraftIssue[]=[];
 const add=(field:keyof LauncherSettings,message:string)=>issues.push({field,message});
 const id=(v:string)=>/^\d{1,30}$/.test(v);
 if(s.campaignMode==='existing'&&!id(s.campaignId.trim()))add('campaignId','Nhập ID chiến dịch hiện có bằng số.');
 if(s.campaignMode!=='existing'&&s.campaignId.trim())add('campaignId','ID chiến dịch đang nhập nhưng chưa chọn dùng chiến dịch hiện có.');
 if(s.budgetAmount.trim()&&!/^\d+(?:\.\d{1,2})?$/.test(s.budgetAmount.trim()))add('budgetAmount','Ngân sách dự kiến cần là số không âm, không chứa đơn vị hoặc dấu phân cách hàng nghìn.');
 if(s.budgetAmount.trim()&&Number(s.budgetAmount.trim())<=0)add('budgetAmount','Ngân sách dự kiến phải lớn hơn 0.');
 if(s.budgetAmount.trim()&&(!s.budgetType||!s.budgetLevel))add('budgetAmount','Chọn cấp và loại ngân sách cho số tiền dự kiến.');
 if((s.budgetType||s.budgetLevel)&&!s.budgetAmount.trim())add('budgetAmount','Chưa nhập số tiền cho ngân sách dự kiến.');
 if(s.budgetType==='lifetime'&&!s.endTime)add('endTime','Ngân sách trọn đời cần được rà soát cùng thời gian kết thúc.');
 const date=(v:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);if(!m)return null;const [y,mo,d,h,mi,sec]=m.slice(1).map(x=>Number(x||0));const t=Date.UTC(y,mo-1,d,h,mi,sec),x=new Date(t);return x.getUTCFullYear()===y&&x.getUTCMonth()===mo-1&&x.getUTCDate()===d&&x.getUTCHours()===h&&x.getUTCMinutes()===mi&&x.getUTCSeconds()===sec?t:null;};
 if(s.startTime&&date(s.startTime)===null)add('startTime','Thời gian bắt đầu không hợp lệ.');
 if(s.endTime&&date(s.endTime)===null)add('endTime','Thời gian kết thúc không hợp lệ.');
 if(s.startTime&&s.endTime&&date(s.startTime)!==null&&date(s.endTime)!==null&&date(s.startTime)!>=date(s.endTime)!)add('endTime','Thời gian kết thúc phải sau thời gian bắt đầu.');
 if((s.startTime||s.endTime)&&!s.timeZone.trim())add('timeZone','Cần ghi múi giờ để đối chiếu với tài khoản.');
 if(s.timeZone.trim())try{new Intl.DateTimeFormat('en',{timeZone:s.timeZone.trim()});}catch{add('timeZone','Múi giờ không nhận diện được; dùng tên như Asia/Ho_Chi_Minh.');}
 for(const key of ['ageMin','ageMax'] as const){const v=s[key].trim();if(v&&(!/^\d+$/.test(v)||Number(v)<13||Number(v)>100))add(key,'Độ tuổi phải là số nguyên từ 13 đến 100; Meta có thể áp dụng giới hạn khác.');}
 if(s.ageMin&&s.ageMax&&Number(s.ageMin)>Number(s.ageMax))add('ageMax','Độ tuổi tối đa nhỏ hơn tối thiểu.');
 if(s.placementMode==='manual'&&!s.placements.trim())add('placements','Bạn chọn vị trí thủ công nhưng chưa ghi vị trí hiển thị.');
 if(s.placementMode==='automatic'&&s.placements.trim())add('placements','Đã ghi vị trí thủ công nhưng đang chọn vị trí tự động; cần đối chiếu.');
 if(s.destinationUrl.trim())try{const u=new URL(s.destinationUrl.trim());if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password)throw Error();}catch{add('destinationUrl','Đường dẫn đích phải là URL HTTP(S) hợp lệ, không chứa thông tin đăng nhập.');}
 for(const key of ['pixelOrDatasetId','instagramId'] as const)if(s[key].trim()&&!id(s[key].trim()))add(key,'ID phải gồm các chữ số; hãy kiểm tra lại.');
 if(s.bidAmount.trim()&&(!/^\d+(?:\.\d{1,2})?$/.test(s.bidAmount.trim())||Number(s.bidAmount.trim())<=0))add('bidAmount','Giới hạn giá thầu phải là số lớn hơn 0.');
 if(s.bidAmount.trim()&&!s.bidStrategy.trim())add('bidStrategy','Chưa ghi chiến lược giá thầu tương ứng.');
 if(s.spendingLimit && (!Number.isFinite(Number(s.spendingLimit)) || Number(s.spendingLimit)<=0))add('spendingLimit','Giới hạn chi tiêu phải lớn hơn 0.');
 return issues;
}
