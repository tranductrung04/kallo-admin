import { BadgeRuleType } from '../types/kallo';

export type CanonicalBadgeIconKey =
  | 'book-open'
  | 'flame'
  | 'users'
  | 'utensils'
  | 'droplets'
  | 'target'
  | 'dumbbell'
  | 'clock'
  | 'scale'
  | 'trophy'
  | 'clipboard-list';

export interface BadgeIconPreset {
  key: CanonicalBadgeIconKey;
  bg: string;
  color: string;
}

export const BADGE_ICON_BY_RULE_TYPE: Record<BadgeRuleType, CanonicalBadgeIconKey> = {
  FIRST_LOG: 'book-open',
  STREAK_DAYS: 'flame',
  FRIENDS_COUNT: 'users',
  MEALS_LOGGED: 'utensils',
  WATER_GOAL_DAYS: 'droplets',
  CALORIE_GOAL_DAYS: 'target',
  WORKOUTS_LOGGED: 'dumbbell',
  ACTIVE_MINUTES_TOTAL: 'clock',
  WEIGHT_LOGS_COUNT: 'scale',
  TOTAL_POINTS: 'trophy',
  MEAL_PLANS_CREATED: 'clipboard-list',
};

export const BADGE_RULE_LABELS: Record<BadgeRuleType, string> = {
  FIRST_LOG: 'Ghi chép đầu tiên',
  STREAK_DAYS: 'Chuỗi ngày ghi chép',
  FRIENDS_COUNT: 'Kết bạn mới',
  MEALS_LOGGED: 'Tổng bữa ăn đã ghi',
  WATER_GOAL_DAYS: 'Ngày đạt mục tiêu nước',
  CALORIE_GOAL_DAYS: 'Ngày đạt mục tiêu calo',
  WORKOUTS_LOGGED: 'Tổng buổi tập đã ghi',
  ACTIVE_MINUTES_TOTAL: 'Tổng phút vận động',
  WEIGHT_LOGS_COUNT: 'Số lần ghi cân nặng',
  TOTAL_POINTS: 'Tổng điểm tích lũy',
  MEAL_PLANS_CREATED: 'Thực đơn đã tạo',
};

export const BADGE_ICON_PRESETS: BadgeIconPreset[] = [
  { key: 'book-open', bg: 'bg-cyan-100 dark:bg-cyan-500/20', color: 'text-cyan-600 dark:text-cyan-300' },
  { key: 'flame', bg: 'bg-orange-100 dark:bg-orange-500/20', color: 'text-orange-600 dark:text-orange-300' },
  { key: 'users', bg: 'bg-violet-100 dark:bg-violet-500/20', color: 'text-violet-700 dark:text-violet-300' },
  { key: 'utensils', bg: 'bg-green-100 dark:bg-green-500/20', color: 'text-green-600 dark:text-green-300' },
  { key: 'droplets', bg: 'bg-sky-100 dark:bg-sky-500/20', color: 'text-sky-600 dark:text-sky-300' },
  { key: 'target', bg: 'bg-teal-100 dark:bg-teal-500/20', color: 'text-teal-700 dark:text-teal-300' },
  { key: 'dumbbell', bg: 'bg-pink-100 dark:bg-pink-500/20', color: 'text-pink-600 dark:text-pink-300' },
  { key: 'clock', bg: 'bg-indigo-100 dark:bg-indigo-500/20', color: 'text-indigo-600 dark:text-indigo-300' },
  { key: 'scale', bg: 'bg-rose-100 dark:bg-rose-500/20', color: 'text-rose-600 dark:text-rose-300' },
  { key: 'trophy', bg: 'bg-amber-100 dark:bg-amber-500/20', color: 'text-amber-600 dark:text-amber-300' },
  { key: 'clipboard-list', bg: 'bg-emerald-100 dark:bg-emerald-500/20', color: 'text-emerald-600 dark:text-emerald-300' },
];

const PRESET_MAP: Record<CanonicalBadgeIconKey, BadgeIconPreset> = BADGE_ICON_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.key] = preset;
    return acc;
  },
  {} as Record<CanonicalBadgeIconKey, BadgeIconPreset>
);

export function isBadgeRuleType(value: unknown): value is BadgeRuleType {
  return typeof value === 'string' && value in BADGE_ICON_BY_RULE_TYPE;
}

export function getBadgeIconPresetByRuleType(
  ruleType?: BadgeRuleType | string | null
): BadgeIconPreset {
  const normalized = (ruleType ?? '').trim().toUpperCase();
  if (isBadgeRuleType(normalized)) {
    return PRESET_MAP[BADGE_ICON_BY_RULE_TYPE[normalized]];
  }
  return PRESET_MAP.trophy;
}
