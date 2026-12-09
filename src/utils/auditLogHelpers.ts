import { AdminAuditLogItem } from '../types/kallo';

export const AUDIT_ACTION_LABELS: Record<string, { vi: string; en: string }> = {
  USER_DISABLED: { vi: 'Khóa tài khoản', en: 'User disabled' },
  USER_ENABLED: { vi: 'Mở khóa tài khoản', en: 'User enabled' },
  USER_CREATED: { vi: 'Tạo tài khoản', en: 'User created' },
  SESSION_REVOKED: { vi: 'Thu hồi phiên', en: 'Session revoked' },
  ALL_SESSIONS_REVOKED: { vi: 'Thu hồi mọi phiên', en: 'All sessions revoked' },
  VERIFICATION_EMAIL_SENT: { vi: 'Gửi email xác minh', en: 'Verification sent' },
  PASSWORD_RESET_SENT: { vi: 'Gửi đặt lại mật khẩu', en: 'Password reset sent' },
  ROLE_CHANGED: { vi: 'Đổi vai trò', en: 'Role changed' },
  FOOD_CREATED: { vi: 'Thêm món ăn', en: 'Food created' },
  FOOD_UPDATED: { vi: 'Cập nhật món ăn', en: 'Food updated' },
  FOOD_HIDDEN: { vi: 'Ẩn món ăn', en: 'Food hidden' },
  FOOD_RESTORED: { vi: 'Khôi phục món ăn', en: 'Food restored' },
  FOOD_VERIFIED: { vi: 'Xác minh món ăn', en: 'Food verified' },
  RECIPE_UPDATED: { vi: 'Cập nhật công thức', en: 'Recipe updated' },
  INGREDIENT_CREATED: { vi: 'Thêm nguyên liệu', en: 'Ingredient created' },
  INGREDIENT_UPDATED: { vi: 'Cập nhật nguyên liệu', en: 'Ingredient updated' },
  INGREDIENT_STATUS_CHANGED: { vi: 'Đổi trạng thái nguyên liệu', en: 'Ingredient toggled' },
  AI_CLASS_MAPPED: { vi: 'Ánh xạ AI Class', en: 'AI class mapped' },
  BARCODE_STATUS_CHANGED: { vi: 'Xử lý mã vạch', en: 'Barcode updated' },
  DATA_IMPORTED: { vi: 'Import dữ liệu', en: 'Data imported' },
  SUBMISSION_APPROVED: { vi: 'Duyệt đề xuất món', en: 'Submission approved' },
  SUBMISSION_REJECTED: { vi: 'Từ chối đề xuất món', en: 'Submission rejected' },
  ACTIVITY_TYPE_CREATED: { vi: 'Thêm loại hoạt động', en: 'Activity created' },
  ACTIVITY_TYPE_UPDATED: { vi: 'Cập nhật hoạt động', en: 'Activity updated' },
  ACTIVITY_TYPE_STATUS_CHANGED: { vi: 'Đổi trạng thái hoạt động', en: 'Activity toggled' },
  CHRONIC_CONDITION_CREATED: { vi: 'Thêm bệnh mãn tính', en: 'Condition created' },
  CHRONIC_CONDITION_UPDATED: { vi: 'Cập nhật bệnh mãn tính', en: 'Condition updated' },
  CHRONIC_CONDITION_STATUS_CHANGED: { vi: 'Đổi trạng thái bệnh', en: 'Condition toggled' },
  BADGE_CREATED: { vi: 'Tạo huy hiệu', en: 'Badge created' },
  BADGE_UPDATED: { vi: 'Cập nhật huy hiệu', en: 'Badge updated' },
  BADGE_STATUS_CHANGED: { vi: 'Đổi trạng thái huy hiệu', en: 'Badge toggled' },
  GAME_POINTS_ADJUSTED: { vi: 'Điều chỉnh điểm', en: 'Points adjusted' },
  GAME_STREAK_ADJUSTED: { vi: 'Điều chỉnh Streak', en: 'Streak adjusted' },
  NOTIFICATION_TEMPLATE_CREATED: { vi: 'Tạo mẫu thông báo', en: 'Template created' },
  NOTIFICATION_TEMPLATE_UPDATED: { vi: 'Sửa mẫu thông báo', en: 'Template updated' },
  NOTIFICATION_TEMPLATE_STATUS_CHANGED: { vi: 'Đổi trạng thái mẫu', en: 'Template toggled' },
  NOTIFICATION_CAMPAIGN_CREATED: { vi: 'Tạo chiến dịch Push', en: 'Campaign created' },
  NOTIFICATION_CAMPAIGN_UPDATED: { vi: 'Sửa chiến dịch Push', en: 'Campaign updated' },
  NOTIFICATION_CAMPAIGN_SCHEDULED: { vi: 'Lên lịch Push', en: 'Campaign scheduled' },
  NOTIFICATION_CAMPAIGN_SENT: { vi: 'Gửi chiến dịch Push', en: 'Campaign sent' },
  NOTIFICATION_CAMPAIGN_CANCELLED: { vi: 'Hủy chiến dịch Push', en: 'Campaign cancelled' },
};

export function formatAuditAction(action: string, lang: 'vi' | 'en'): string {
  const mapped = AUDIT_ACTION_LABELS[action];
  if (mapped) return mapped[lang];
  return action ? action.replace(/_/g, ' ') : '—';
}

export function formatAuditTimestamp(iso: string, locale: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const timeStr = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const dateStr = new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
  return `${timeStr} · ${dateStr}`;
}

export function getAuditToneClasses(tone: AdminAuditLogItem['actionTone']): string {
  switch (tone) {
    case 'danger':
      return 'bg-error-container text-on-error-container';
    case 'success':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'warning':
      return 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
    default:
      return 'bg-primary-fixed text-primary dark:text-primary-fixed-dim';
  }
}
