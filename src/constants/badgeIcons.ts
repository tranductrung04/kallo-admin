export type CanonicalBadgeIconKey =
  | 'book-open'
  | 'flame'
  | 'calendar'
  | 'crown'
  | 'users'
  | 'trophy'
  | 'badge-check'
  | 'target'
  | 'droplets'
  | 'dumbbell';

export interface BadgeIconPreset {
  key: CanonicalBadgeIconKey;
  bg: string;
  color: string;
}

export const BADGE_ICON_PRESETS: BadgeIconPreset[] = [
  { key: 'book-open', bg: 'bg-cyan-100 dark:bg-cyan-500/20', color: 'text-cyan-600 dark:text-cyan-300' },
  { key: 'flame', bg: 'bg-orange-100 dark:bg-orange-500/20', color: 'text-orange-600 dark:text-orange-300' },
  { key: 'calendar', bg: 'bg-emerald-100 dark:bg-emerald-500/20', color: 'text-emerald-600 dark:text-emerald-300' },
  { key: 'crown', bg: 'bg-rose-100 dark:bg-rose-500/20', color: 'text-rose-600 dark:text-rose-300' },
  { key: 'users', bg: 'bg-violet-100 dark:bg-violet-500/20', color: 'text-violet-700 dark:text-violet-300' },
  { key: 'trophy', bg: 'bg-amber-100 dark:bg-amber-500/20', color: 'text-amber-600 dark:text-amber-300' },
  { key: 'badge-check', bg: 'bg-indigo-100 dark:bg-indigo-500/20', color: 'text-indigo-600 dark:text-indigo-300' },
  { key: 'target', bg: 'bg-teal-100 dark:bg-teal-500/20', color: 'text-teal-700 dark:text-teal-300' },
  { key: 'droplets', bg: 'bg-sky-100 dark:bg-sky-500/20', color: 'text-sky-600 dark:text-sky-300' },
  { key: 'dumbbell', bg: 'bg-pink-100 dark:bg-pink-500/20', color: 'text-pink-600 dark:text-pink-300' },
];

const PRESET_MAP: Record<CanonicalBadgeIconKey, BadgeIconPreset> = BADGE_ICON_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.key] = preset;
    return acc;
  },
  {} as Record<CanonicalBadgeIconKey, BadgeIconPreset>
);

const LEGACY_BADGE_ICON_ALIASES: Record<string, CanonicalBadgeIconKey> = {
  'first-log': 'book-open',
  'streak-7': 'flame',
  'streak-30': 'calendar',
  'streak-100': 'crown',
  'first-friend': 'users',
  'challenger-1': 'trophy',
  'challenger-5': 'badge-check',
  'weight-goal-reached': 'target',
  local_fire_department: 'flame',
  water_drop: 'droplets',
  emoji_events: 'trophy',
  military_tech: 'crown',
  verified: 'badge-check',
  restaurant: 'book-open',
  directions_run: 'dumbbell',
  pie_chart: 'target',
};

export function resolveBadgeIconPreset(rawIconKey?: string | null, code?: string | null): BadgeIconPreset {
  const key = (rawIconKey ?? '').trim().toLowerCase();
  if (key in PRESET_MAP) {
    return PRESET_MAP[key as CanonicalBadgeIconKey];
  }
  if (key in LEGACY_BADGE_ICON_ALIASES) {
    return PRESET_MAP[LEGACY_BADGE_ICON_ALIASES[key]];
  }
  const upperCode = (code ?? '').trim().toUpperCase();
  if (upperCode === 'FIRST_LOG') return PRESET_MAP['book-open'];
  if (upperCode === 'STREAK_7') return PRESET_MAP.flame;
  if (upperCode === 'STREAK_30') return PRESET_MAP.calendar;
  if (upperCode === 'STREAK_100') return PRESET_MAP.crown;
  if (upperCode === 'FIRST_FRIEND') return PRESET_MAP.users;
  if (upperCode === 'CHALLENGER_1') return PRESET_MAP.trophy;
  if (upperCode === 'CHALLENGER_5') return PRESET_MAP['badge-check'];
  if (upperCode === 'WEIGHT_GOAL_REACHED') return PRESET_MAP.target;
  return PRESET_MAP.trophy;
}
