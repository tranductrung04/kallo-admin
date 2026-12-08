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
  affectedUsers: number;
  active: boolean;
  version?: number;
}

export type DevicePlatform = 'ANDROID' | 'IOS';
export type GoalType = 'LOSE_WEIGHT' | 'MAINTAIN_WEIGHT' | 'GAIN_WEIGHT';
export type CampaignSendMode = 'DRAFT' | 'SEND_NOW' | 'SCHEDULE';

export type PushCampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'PARTIAL_FAILED'
  | 'FAILED'
  | 'CANCELLED';

export type NotificationType =
  | 'WATER_REMINDER'
  | 'MEAL_REMINDER'
  | 'CALORIE_OVER'
  | 'BADGE_EARNED'
  | 'FRIEND_REQUEST'
  | 'FRIEND_OVERTAKE'
  | 'CHAT_REPLY'
  | 'FOOD_SUBMISSION_APPROVED'
  | 'FOOD_SUBMISSION_REJECTED'
  | 'SYSTEM';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: string;
  category: 'moderation' | 'security' | 'system' | 'gamification' | 'reminder' | 'alert';
  targetRoute?: RouteId;
}

export interface NotificationPageResult {
  items: NotificationItem[];
  nextCursor: string | null;
  unreadCount: number;
}

export interface NotificationAudienceFilter {
  scope?: 'ALL' | 'SEGMENT';
  platforms: DevicePlatform[];
  appVersions: string[];
  goals: GoalType[];
}

export interface AdminNotificationAudienceOptions {
  platforms: DevicePlatform[];
  appVersions: string[];
  goals: GoalType[];
  broadcastEnabled: boolean;
  largeAudienceConfirmationThreshold: number;
}

export interface AdminNotificationAudienceEstimate {
  estimatedUsers: number;
  estimatedPushDevices: number;
  requiresConfirmation: boolean;
  byPlatform: Record<DevicePlatform, number>;
  byGoal: Record<GoalType, number>;
}

export interface PushCampaignItem {
  id: string;
  clientRequestId: string;
  templateId?: string;
  name: string;
  status: PushCampaignStatus;
  audienceFilter: NotificationAudienceFilter;
  variables: Record<string, string>;
  titleVi: string;
  bodyVi: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  scheduledAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  reason?: string;
  estimatedUsers: number;
  targetedUsers: number;
  deliveredInApp: number;
  pushDispatched: number;
  suppressedCount: number;
  duplicateCount: number;
  failedCount: number;
  failureSummary?: string;
  livePushedCount: number | null;
  liveReadCount: number | null;
  liveDeletedCount: number | null;
  replayed: boolean;
  version: number;
  createdBy?: string;
  updatedBy?: string;
  cancelledBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminNotificationCampaign = PushCampaignItem;

export interface AdminNotificationTemplate {
  id: string;
  code: string;
  name: string;
  description?: string;
  titleVi: string;
  bodyVi: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  active: boolean;
  version: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignPayload {
  clientRequestId: string;
  name: string;
  mode: CampaignSendMode;
  templateId?: string;
  variables?: Record<string, string>;
  audience?: NotificationAudienceFilter;
  titleVi?: string;
  bodyVi?: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  scheduledAt?: string;
  confirmLargeAudience?: boolean;
  reason?: string;
}

export interface UpdateCampaignPayload {
  version: number;
  name: string;
  templateId?: string;
  variables?: Record<string, string>;
  audience?: NotificationAudienceFilter;
  titleVi?: string;
  bodyVi?: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  scheduledAt?: string;
  reason?: string;
}

export interface ScheduleCampaignPayload {
  version: number;
  scheduledAt: string;
  reason: string;
}

export interface SendCampaignPayload {
  version: number;
  confirmLargeAudience?: boolean;
  reason: string;
}

export interface VersionedReasonPayload {
  version: number;
  reason: string;
}

export interface CreateTemplatePayload {
  code: string;
  name: string;
  description?: string;
  titleVi: string;
  bodyVi: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  active: boolean;
}

export interface UpdateTemplatePayload {
  version: number;
  name: string;
  description?: string;
  titleVi: string;
  bodyVi: string;
  titleEn?: string;
  bodyEn?: string;
  pushTitleVi?: string;
  pushBodyVi?: string;
  pushTitleEn?: string;
  pushBodyEn?: string;
  deepLink?: string;
  active: boolean;
  reason?: string;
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

export interface AdminBadgeStats {
  badgeId: string;
  asOf?: string;
  earnedCount: number;
  earnedInPeriod: number;
  activeUsers: number;
  holderRate: number;
  firstEarnedAt?: string;
  lastEarnedAt?: string;
  pointsAwarded: number;
  earnedByDay: DailyBadgeAwardStat[];
}

export interface AdminBadgeRecipient {
  userId: string;
  displayName: string;
  email: string;
  earnedAt: string;
}

export type PointSource = 'BADGE' | 'ADMIN_ADJUSTMENT';
export type StreakOverrideKind = 'GRANT' | 'REVOKE';
export type StreakAdjustmentOp = 'GRANT_DAYS' | 'REVOKE_DAYS' | 'CLEAR_OVERRIDES';
export type GameAdjustmentKind = 'POINTS' | 'STREAK_GRANT' | 'STREAK_REVOKE' | 'STREAK_CLEAR';

export interface AdminStreakOverrideItem {
  date: string;
  kind: StreakOverrideKind;
}

export interface AdminPointTransaction {
  id: string;
  points: number;
  sourceType: PointSource;
  sourceId?: string;
  occurredAt: string;
}

export interface AdminGameAdjustmentItem {
  id: string;
  userId: string;
  actorId: string;
  kind: GameAdjustmentKind;
  pointsDelta?: number;
  dateFrom?: string;
  dateTo?: string;
  resetLongest: boolean;
  reason: string;
  clientRequestId: string;
  beforeState?: Record<string, unknown>;
  afterState?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminUserGameState {
  userId: string;
  points: {
    allTime: number;
  };
  streak: {
    current: number;
    longest: number;
    lastCompletedDate?: string;
    todayCompleted: boolean;
    atRisk: boolean;
    overrides: AdminStreakOverrideItem[];
  };
  badgesEarned: number;
  recentAdjustments: AdminGameAdjustmentItem[];
}

export interface AdminPointsAdjustmentResult {
  adjustmentId: string;
  kind: GameAdjustmentKind;
  delta: number;
  before: { allTime: number };
  after: { allTime: number };
  replayed: boolean;
  createdAt: string;
}

export interface AdminBadgeRef {
  id: string;
  name: string;
}

export interface AdminStreakSnapshot {
  current: number;
  longest: number;
  lastCompletedDate?: string;
}

export interface AdminStreakAdjustmentResult {
  adjustmentId?: string;
  changed: boolean;
  before: AdminStreakSnapshot;
  after: AdminStreakSnapshot;
  badgesGranted: AdminBadgeRef[];
  badgesWouldBeGranted: AdminBadgeRef[];
  replayed: boolean;
  createdAt?: string;
}

