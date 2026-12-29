import type {LauncherObjective} from '@/lib/launcher-objectives';
export interface TranslatedMetaError {
  code: string;
  subcode?: string;
  field?: string;
  title: string;
  cause: string;
  fix: string;
}

const META_ERROR_MAP: Record<string, Omit<TranslatedMetaError, "code" | "subcode">> = {
  "190": {
    field: "metaSystemUserToken",
    title: "Meta không xác thực được token",
    cause: "Token có thể hết hạn, bị thu hồi hoặc không hợp lệ; cần kiểm tra kết nối để xác định nguyên nhân.",
    fix: "Quản trị viên kiểm tra token và các quyền cần thiết trong Cài đặt kết nối. Không gửi token qua chat.",
  },
  "100:1487390": {
    field: "effectiveObjectStoryId",
    title: "Post ID không thuộc Fanpage hoặc chưa công khai",
    cause: "Mã bài viết (effective_object_story_id) không khớp với Fanpage đang chọn hoặc bài viết đang bị giới hạn đối tượng.",
    fix: "Kiểm tra lại tiền tố {page_id} trong mã Post ID khớp với Page đang chọn, hoặc dùng nút Kéo bài từ Fanpage.",
  },
  "100:1885183": {
    field: "ctaType",
    title: "Nút CTA không tương thích với Mục tiêu chiến dịch",
    cause: "Mục tiêu Tin nhắn (OUTCOME_ENGAGEMENT / Messenger) bắt buộc sử dụng nút Gửi tin nhắn (SEND_MESSAGE).",
    fix: "Đổi nút CTA bài viết sang SEND_MESSAGE hoặc chọn bài viết khác có gắn nút Gửi tin nhắn.",
  },
  "100:2446391": {
    field: "dailyBudget",
    title: "Ngân sách ngày thấp hơn mức tối thiểu của Meta",
    cause: "Ngân sách nhóm quảng cáo nhỏ hơn mức tối thiểu theo tiền tệ tài khoản (~25.000đ/ngày).",
    fix: "Tăng ngân sách ngày tối thiểu lên 50.000đ trở lên.",
  },
  "2635": {
    field: "adAccountMetaId",
    title: "Tài khoản quảng cáo đang bị vô hiệu hóa hoặc nợ ngưỡng",
    cause: "Tài khoản quảng cáo đích có account_status khác 1 (bị hạn chế hoặc lỗi thẻ thanh toán).",
    fix: "Thanh toán số dư nợ ngưỡng trong Meta Billing hoặc chuyển sang tài khoản quảng cáo khác đang hoạt động.",
  },
  "1487851": {
    field: "creativeId",
    title: "Video Google Drive không thể tải do vượt 100MB hoặc chưa mở quyền xem",
    cause: "Meta máy chủ không kéo được file_url vì Drive hiện trang cảnh báo quét virus (>100MB) hoặc file chưa chia sẻ quyền.",
    fix: "Nén video xuống dưới 80MB và bật quyền 'Bất kỳ ai có đường liên kết đều xem được' trên Google Drive.",
  },
  "17": {
    field: "rateLimit",
    title: "Vượt hạn mức gọi API Meta (User Request Limit Reached)",
    cause: "Tài khoản vượt quá 100% hạn mức x-business-use-case-usage trong khung giờ hiện tại.",
    fix: "Bật chế độ Giãn chu kỳ đồng bộ trong mục Hệ thống và thử lại sau 15 phút.",
  },
  "80004": {
    field: "rateLimit",
    title: "Quá nhiều yêu cầu lên cùng một Tài khoản quảng cáo",
    cause: "Meta giới hạn tần suất tạo chiến dịch đồng loạt trên tài khoản này.",
    fix: "Giảm số nhóm đẩy cùng lúc hoặc chờ 3-5 phút rồi đẩy tiếp.",
  },
};

export function translateMetaError(
  errorCode: string | number,
  errorSubcode?: string | number,
  fallbackMessage?: string
): TranslatedMetaError {
  const code = String(errorCode);
  const subcode = errorSubcode ? String(errorSubcode) : undefined;
  const combinedKey = subcode ? `${code}:${subcode}` : code;
  const match = META_ERROR_MAP[combinedKey] ?? META_ERROR_MAP[code];

  if (match) {
    return { code, subcode, ...match };
  }

  return {
    code,
    subcode,
    title: `Lỗi Meta API (Mã ${combinedKey})`,
    cause: fallbackMessage || "Meta Marketing API từ chối yêu cầu tạo chiến dịch.",
    fix: "Kiểm tra lại quyền tài khoản quảng cáo, Fanpage và cấu hình mục tiêu trước khi thử lại.",
  };
}

export interface PreflightInput {
  flowType: "flow1_drive" | "flow2_post_id" | "flow3_video_id";
  objective: LauncherObjective;
  endTime?: string;
  groupPeriod?: string;
  groupTotal?: string;
  budgetLevel?: string;
  budgetType?: string;
  budgetAmount?: string;
  dailyBudget: number;
  dailyBudgetSafetyCap: number;
  adAccountMetaId: string;
  adAccountStatus?: number | null;
  accountStatuses?: Array<{id: string; status: number | null}>;
  hasCreative?: boolean;
  productCode?: string;
  targetPresetCodes?: string[];
  pageMetaId: string;
  ctaType: string;
  effectiveObjectStoryId?: string;
  creativeFileSizeMb?: number;
  targetPresetIds?: number[];
  adAccountIds?: string[];
  hasCachedVideo?: boolean;
}

export interface PreflightCheckItem {
  id: string;
  field: string;
  level: "pass" | "warning" | "error";
  title: string;
  detail: string;
}

export function runPreflightChecks(input: PreflightInput): {
  canLaunch: boolean;
  hasWarnings: boolean;
  checks: PreflightCheckItem[];
} {
  const checks: PreflightCheckItem[] = [];

  checks.push({id: "not_connected", field: "status", level: "warning", title: "Chưa kết nối tạo quảng cáo thật", detail: "Kiểm tra chỉ dùng dữ liệu đã lưu; không xác nhận quyền hay trạng thái hiện tại trên Meta."});
  const ids = (input.adAccountIds?.length ? input.adAccountIds : [input.adAccountMetaId]).filter(Boolean);
  if (!ids.length) checks.push({id:"ad_account_missing",field:"adAccountMetaId",level:"error",title:"Chưa chọn tài khoản quảng cáo",detail:"Chọn ít nhất một tài khoản đã lưu."});
  else {
    const statuses = input.accountStatuses ?? ids.map(id => ({id,status:input.adAccountStatus ?? null}));
    const bad = statuses.filter(a => a.status !== null && a.status !== 1);
    const unknown = ids.filter(id => !statuses.some(a => a.id === id && a.status !== null));
    if (bad.length) checks.push({id:"ad_account_unhealthy",field:"adAccountMetaId",level:"error",title:"Có tài khoản có trạng thái đã lưu khác hoạt động",detail:`Kiểm tra: ${bad.map(a => a.id).join(', ')}. Dữ liệu có thể đã cũ.`});
    if (unknown.length) checks.push({id:"ad_account_unknown",field:"adAccountMetaId",level:"warning",title:"Chưa biết trạng thái một số tài khoản",detail:`Chưa xác minh: ${unknown.join(', ')}. Dữ liệu lưu không xác nhận quyền trên Meta.`});
    if (!bad.length && !unknown.length) checks.push({id:"ad_account_ok",field:"adAccountMetaId",level:"pass",title:"Các tài khoản có trạng thái hoạt động trong dữ liệu đã lưu",detail:"Không xác nhận trạng thái hay quyền hiện tại trên Meta."});
  }
  if (ids.length > 1) checks.push({id:"multi_account_unverified",field:"adAccountMetaId",level:"warning",title:"Nhiều tài khoản chưa được ánh xạ riêng",detail:"Chưa kiểm tra riêng Page, Pixel, video, lịch, ngân sách và quyền cho từng tài khoản; không xem đây là cấu hình sẵn sàng đăng."});
  if (!input.pageMetaId) checks.push({id:"page_missing",field:"pageMetaId",level:"error",title:"Chưa chọn Trang",detail:"Chọn Trang cho bản nháp."});
  if (!input.productCode) checks.push({id:"product_missing",field:"productCode",level:"error",title:"Chưa chọn sản phẩm",detail:"Chọn sản phẩm cho bản nháp."});
  if (!input.targetPresetCodes?.length) checks.push({id:"target_missing",field:"targetPresetCodes",level:"warning",title:"Chưa chọn mẫu target",detail:"Kiểm tra lại nhóm đối tượng trước khi hoàn thiện bản nháp."});

  // Budget checks are local only, not Meta minimum or currency validation.
  if (input.budgetLevel === '') {
    checks.push({id:'budget_level',field:'budgetLevel',level:'error',title:'Chưa chọn cấp ngân sách',detail:'Chọn ngân sách chiến dịch hoặc nhóm ở bước 2.'});
  } else if (input.budgetLevel === 'campaign') {
    const amount = Number(input.budgetAmount);
    if (!['daily','lifetime'].includes(input.budgetType || '') || !/^\d+$/.test(input.budgetAmount?.trim() || '') || !Number.isSafeInteger(amount) || amount <= 0) {
      checks.push({id:'campaign_budget_missing',field:'budgetAmount',level:'error',title:'Chưa nhập đủ ngân sách chiến dịch',detail:'Chọn loại và nhập số tiền dương; cần đối chiếu tiền tệ và điều kiện tài khoản Meta.'});
    } else if (input.budgetType==='lifetime' && (!input.endTime || !Number.isFinite(Date.parse(input.endTime)))) {
      checks.push({id:'campaign_end',field:'endTime',level:'error',title:'Thiếu thời gian kết thúc',detail:'Chọn thời gian kết thúc hợp lệ ở phần nhóm quảng cáo.'});
    } else if (input.budgetType==='daily' && amount>input.dailyBudgetSafetyCap) {
      checks.push({id:'campaign_cap',field:'budgetAmount',level:'warning',title:'CBO vượt ngưỡng ngày nội bộ',detail:'Rà soát ngân sách chiến dịch trước khi sử dụng.'});
    } else {
      checks.push({id:'campaign_budget_unverified',field:'budgetAmount',level:'warning',title:'Ngân sách chiến dịch chưa được Meta xác minh',detail:'Số tiền là thông tin dự kiến; chưa kiểm tra mức tối thiểu hoặc tiền tệ tài khoản.'});
    }
  } else if (input.budgetLevel==='adset' && input.groupPeriod==='lifetime') {
    const amount=Number(input.groupTotal);
    if (!/^\d+$/.test(input.groupTotal?.trim()||'') || !Number.isSafeInteger(amount) || amount<=0)
      checks.push({id:'group_total',field:'groupTotal',level:'error',title:'Thiếu ngân sách trọn đời',detail:'Nhập số tiền nguyên dương cho mỗi nhóm.'});
    if (!input.endTime || !Number.isFinite(Date.parse(input.endTime)))
      checks.push({id:'group_end',field:'endTime',level:'error',title:'Thiếu thời gian kết thúc',detail:'Chọn ngày kết thúc cho ngân sách trọn đời.'});
  } else if (!Number.isFinite(input.dailyBudget) || input.dailyBudget <= 0) {
    checks.push({id:'budget_min',field:'dailyBudget',level:'error',title:'Chưa nhập ngân sách ngày của nhóm',detail:'Nhập số tiền dương. Mức tối thiểu thực tế phụ thuộc cấu hình và tài khoản Meta.'});
  } else if (input.dailyBudget > input.dailyBudgetSafetyCap) {
    checks.push({id:'budget_cap',field:'dailyBudget',level:'warning',title:`Ngân sách ngày vượt ngưỡng an toàn nội bộ (${input.dailyBudgetSafetyCap.toLocaleString("vi-VN")}đ)`,detail:'Kiểm tra lại số tiền và tiền tệ tài khoản.'});
  } else {
    checks.push({id:'budget_ok',field:'dailyBudget',level:'warning',title:'Ngân sách nhóm chưa được Meta xác minh',detail:'Đây chỉ là kiểm tra nội bộ, không xác nhận mức tối thiểu của Meta.'});
  }

  // 4. CTA compatibility with Objective
  if (!input.ctaType.trim()) {
    checks.push({id:"cta_missing",field:"ctaType",level:"error",title:"Chưa chọn CTA",detail:"Chọn CTA cho bản nháp; kiểm tra này không xác minh tính tương thích thực tế trên Meta."});
  } else if (input.objective === "MESSAGES" && input.ctaType !== "SEND_MESSAGE") {
    checks.push({
      id: "cta_mismatch",
      field: "ctaType",
      level: "error",
      title: "Nút CTA không tương thích với mục tiêu Tin nhắn",
      detail: `Đang chọn CTA "${input.ctaType}", nhưng mục tiêu Tin nhắn yêu cầu nút "SEND_MESSAGE" (lỗi Meta 100:1885183).`,
    });
  } else {
    checks.push({
      id: "cta_ok",
      field: "ctaType",
      level: "pass",
      title: "CTA đã vượt kiểm tra nội bộ",
      detail: `Đã chọn ${input.ctaType}; chưa xác minh tính tương thích thực tế trên Meta.`,
    });
  }

  // 5. Flow-specific checks
  if (input.flowType === "flow1_drive") {
    if (!input.hasCreative) {
      checks.push({id:"drive_creative_missing",field:"creativeId",level:"error",title:"Chưa chọn media trong kho",detail:"Chọn media đã lưu trước khi kiểm tra dung lượng."});
    } else if (!input.creativeFileSizeMb || !Number.isFinite(input.creativeFileSizeMb)) {
      checks.push({id:"drive_size_unknown",field:"creativeId",level:"warning",title:"Chưa biết dung lượng media",detail:"Dữ liệu đã lưu không đủ để kiểm tra dung lượng."});
    } else if (input.creativeFileSizeMb >= 80) {
      checks.push({
        id: "drive_size_warning",
        field: "creativeId",
        level: "warning",
        title: `Video dung lượng lớn (${input.creativeFileSizeMb} MB ≥ 80 MB)`,
        detail: "Cảnh báo vàng: Nên nén video xuống dưới 80MB để tránh Google Drive chèn trang cảnh báo quét virus ở mốc 100MB khi Meta kéo file_url.",
      });
    } else {
      checks.push({
        id: "drive_size_ok",
        field: "creativeId",
        level: "pass",
        title: "Dung lượng video Google Drive đạt chuẩn (< 80MB)",
        detail: "Dung lượng theo dữ liệu đã lưu dưới 80 MB; chưa kiểm tra quyền truy cập hay khả năng dùng với Meta.",
      });
    }
  }

  if (input.flowType === "flow2_post_id") {
    const postId = (input.effectiveObjectStoryId || "").trim();
    if (!/^\d+_\d+$/.test(postId)) {
      checks.push({
        id: "post_id_invalid",
        field: "effectiveObjectStoryId",
        level: "error",
        title: "Mã Post ID không đúng định dạng {page_id}_{post_id}",
        detail: "Vui lòng chọn bài viết từ Kho meta_posts hoặc nhập đúng định dạng {page_id}_{post_id}.",
      });
    } else if (input.pageMetaId && !postId.startsWith(`${input.pageMetaId}_`)) {
      checks.push({
        id: "post_id_page_mismatch",
        field: "effectiveObjectStoryId",
        level: "error",
        title: "Post ID không khớp với Fanpage đang chọn",
        detail: `Post ID "${postId}" không bắt đầu bằng Page ID "${input.pageMetaId}". Cần kiểm tra lại trước khi sử dụng.`,
      });
    } else {
      checks.push({
        id: "post_id_ok",
        field: "effectiveObjectStoryId",
        level: "pass",
        title: "Định dạng Post ID khớp Page ID đã chọn",
        detail: "Chỉ kiểm tra định dạng; chưa xác nhận bài viết hoặc quyền truy cập trên Meta.",
      });
    }
  }

  if (input.flowType === "flow3_video_id") {
    if (!input.hasCachedVideo) {
      checks.push({
        id: "video_cache_missing",
        field: "creativeId",
        level: "error",
        title: "Video chưa có trong meta_media_cache của tài khoản đích",
        detail: "Luồng 3 yêu cầu video đã được tải lên tài khoản này trước đó. Hãy dùng Luồng 1 cho lần đầu tiên.",
      });
    } else {
      checks.push({
        id: "video_cache_hit",
        field: "creativeId",
        level: "pass",
        title: "Đã tìm thấy meta_video_id trong bộ đệm (Cache Hit)",
        detail: "Tìm thấy bản ghi đã lưu; chưa xác nhận Video ID hoặc quyền truy cập trên Meta.",
      });
    }
  }

  const canLaunch = !checks.some((c) => c.level === "error");
  const hasWarnings = checks.some((c) => c.level === "warning");

  return { canLaunch, hasWarnings, checks };
}
