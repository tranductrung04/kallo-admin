export type RouteId =
  | 'dashboard'
  | 'users'
  | 'user-detail'
  | 'foods'
  | 'food-form'
  | 'food-import'
  | 'food-review'
  | 'ingredients'
  | 'activities'
  | 'conditions'
  | 'badges'
  | 'notifications'
  | 'notification-create'
  | 'login';

export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'active' | 'locked';
export type AuthProvider = 'google' | 'email';

export interface UserSession {
  id: string;
  device: string;
  os: string;
  icon: string;
  location: string;
  ip: string;
  lastActive: string;
  current?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  actionType: 'info' | 'warning' | 'danger' | 'success';
  detail: string;
  actor: string;
  ip: string;
}

export interface KalloUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  provider: AuthProvider;
  verified: boolean;
  role: UserRole;
  status: UserStatus;
  goal: string;
  tdee: number;
  kPoints: number;
  createdAt: string;
  lastLogin: string;
  securityLevel: string;
  twoFactorEnabled: boolean;
  sessions: UserSession[];
  auditLogs: AuditLogEntry[];
}

export type FoodSource = 'system' | 'user' | 'barcode';
export type MealTime = 'Sáng' | 'Trưa' | 'Tối' | 'Bữa phụ';

export interface FoodIngredientLine {
  ingredientId: string;
  name: string;
  grams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbPer100g: number;
  fatPer100g: number;
}

export interface FoodItem {
  id: string;
  name: string;
  englishName?: string;
  category: string;
  source: FoodSource;
  barcode?: string;
  price?: number;
  image: string;
  portionLabel: string;
  portionGrams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  sodiumPer100g: number;
  meals: MealTime[];
  allergens: string[];
  ingredients: FoodIngredientLine[];
  hidden: boolean;
  isDraft?: boolean;
  updatedAt: string;
}

export type ImportRowStatus = 'valid' | 'error' | 'duplicate';

export interface ImportFoodRow {
  rowNum: number;
  name: string;
  category: string;
  barcode: string;
  price?: number;
  portionLabel: string;
  portionGrams: number;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  status: ImportRowStatus;
  issueMessage?: string;
  duplicateMatchId?: string;
  duplicateMatchName?: string;
}

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface FoodSubmission {
  id: string;
  foodName: string;
  category: string;
  submitterName: string;
  submitterId: string;
  submitterAvatar: string;
  submittedAt: string;
  aiConfidence: number;
  image: string;
  portionLabel: string;
  portionGrams: number;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  fiber: number;
  sodium: number;
  ingredients: string[];
  duplicateWarning?: {
    matchedId: string;
    matchedName: string;
    similarity: number;
    systemKcal: number;
    systemProtein: number;
    systemCarb: number;
    systemFat: number;
  };
  status: SubmissionStatus;
  rejectReason?: string;
  reviewerNote?: string;
}

export interface IngredientItem {
  id: string;
  name: string;
  group: string;
  unit: string;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  fiber: number;
  sodium: number;
  isAllergen: boolean;
  allergens: string[];
  active: boolean;
  usedInDishes: number;
}

export type BadgeRuleType =
  | 'FIRST_LOG'
  | 'STREAK_DAYS'
  | 'FRIENDS_COUNT'
  | 'MEALS_LOGGED'
  | 'WATER_GOAL_DAYS'
  | 'CALORIE_GOAL_DAYS'
  | 'WORKOUTS_LOGGED'
  | 'ACTIVE_MINUTES_TOTAL'
  | 'WEIGHT_LOGS_COUNT'
  | 'TOTAL_POINTS'
  | 'MEAL_PLANS_CREATED';

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  ruleType: BadgeRuleType;
  ruleLabel: string;
  threshold: number;
  kPoints: number;
  displayOrder: number;
  earnedCount: number;
  active: boolean;
  locked?: boolean;
  version?: number;
}

export interface GamificationBadgeSummary {
  total: number;
  active: number;
  awardedTotal: number;
  awardedInPeriod: number;
}

export interface TopBadgeStat {
  id: string;
  name: string;
  earnedCount: number;
}

export interface DailyBadgeAwardStat {
  date: string;
  count: number;
}

export interface GamificationOverview {
  asOf?: string;
  badges: GamificationBadgeSummary;
  topBadges: TopBadgeStat[];
  badgeAwardsByDay: DailyBadgeAwardStat[];
}

export type ActivityCategory = 'Đi bộ' | 'Chạy' | 'Đạp xe' | 'Bơi' | 'Gym' | 'Thân và tâm' | 'Thể thao';
export type GpsTrackingMode = 'gps' | 'laps' | 'none';

export interface ActivityTypeItem {
  id: string;
  code: string;
  name: string;
  englishName: string;
  category: ActivityCategory;
  image?: string;
  metLight: number;
  metModerate: number;
  metVigorous: number;
  gpsMode: GpsTrackingMode;
  displayOrder: number;
  icon: string;
  iconBg: string;
  iconColor: string;
  categoryBg: string;
  categoryColor: string;
  active: boolean;
}

export interface ChronicConditionItem {
  id: string;
  code: string;
  name: string;
  description: string;
  badgeText: string;
  badgeTone: 'danger' | 'secondary' | 'neutral';
  secondaryBadge?: string;
  highlightText: string;
  highlightIcon: string;
  highlightTone: 'primary' | 'tertiary' | 'danger' | 'neutral';
  affectedUsers: number;
  sodiumLimitMg?: number;
  active: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'moderation' | 'security' | 'system' | 'gamification';
  timeAgo: string;
  read: boolean;
  targetRoute?: RouteId;
}

export type PushCampaignStatus = 'sent' | 'scheduled' | 'failed' | 'draft';

export interface PushCampaignItem {
  id: string;
  title: string;
  body: string;
  audienceLabel: string;
  audienceKey: 'all' | 'vip' | 'diabetes' | 'bp' | 'inactive' | 'custom';
  audienceBadgeCls: string;
  timeDisplay: string;
  timeSubtext: string;
  recipientsCount: number;
  recipientsSubtext: string;
  readRate: number | null;
  readCountText?: string;
  status: PushCampaignStatus;
  icon: string;
  iconBg: string;
  iconColor: string;
  deepLink: string;
  bannerImage?: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorId: string;
  action: string;
  actionTone: 'info' | 'warning' | 'danger' | 'success';
  targetType: string;
  targetId?: string;
  targetKey?: string;
  reason?: string;
  ipAddress?: string;
  createdAt: string;
}

