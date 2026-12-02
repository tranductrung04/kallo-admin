import { ActivityCategory } from '../types/kallo';

const ACTIVITY_CODE_IMAGE_MAP: Record<string, string> = {
  WALK_BRISK: '/assets/activity/sports/d_walking.jpg',
  WALKING: '/assets/activity/sports/d_walking.jpg',
  RUN_8KMH: '/assets/activity/running_track.jpg',
  RUNNING: '/assets/activity/running_track.jpg',
  RUNNING_FAST: '/assets/activity/running_track.jpg',
  JOGGING: '/assets/activity/sports/c_jogging.jpg',
  MARATHON: '/assets/activity/sports/m_marathon.jpg',
  TRACK_AND_FIELD: '/assets/activity/running_track.jpg',
  CYCLING_MODERATE: '/assets/activity/cycling_track.jpg',
  CYCLING: '/assets/activity/cycling_track.jpg',
  BICYCLING_STATIONARY: '/assets/activity/sports/d_bicycling_stationary.jpg',
  SWIM_GENERAL: '/assets/activity/sports/b_swimming.jpg',
  SWIMMING: '/assets/activity/sports/b_swimming.jpg',
  YOGA_HATHA: '/assets/activity/yoga_practice.jpg',
  YOGA: '/assets/activity/yoga_practice.jpg',
  BADMINTON: '/assets/activity/badminton_court.jpg',
  PICKLEBALL: '/assets/activity/pickleball_court.jpg',
  AUSTRALIAN_FOOTBALL: '/assets/activity/australian_football.jpg',
  WEIGHT_TRAINING: '/assets/activity/sports/t_weight_training.jpg',
  WEIGHT_LIFTING: '/assets/activity/sports/c_weight_lifting.jpg',
  SOCCER: '/assets/activity/sports/b_soccer.jpg',
  FUTSAL: '/assets/activity/sports/b_futsal.jpg',
  HIKING: '/assets/activity/sports/d_hiking.jpg',
  JUMP_ROPE: '/assets/activity/sports/n_jump_rope.jpg',
  TABLE_TENNIS: '/assets/activity/sports/b_table_tennis.jpg',
  BASKETBALL: '/assets/activity/sports/b_basketball.jpg',
  GENERAL_WORKOUT: '/assets/activity/sports/w_workout.jpg',
  WORKOUT: '/assets/activity/sports/w_workout.jpg',
  BASEBALL: '/assets/activity/sports/b_baseball.jpg',
  BOWLING: '/assets/activity/sports/b_bowling.jpg',
  CALISTHENICS: '/assets/activity/sports/b_calisthenics.jpg',
  HANDBALL: '/assets/activity/sports/b_handball.jpg',
  CROQUET: '/assets/activity/sports/b_croquet.jpg',
  BILLIARDS: '/assets/activity/sports/b_billiards.jpg',
  RACQUETBALL: '/assets/activity/sports/b_racquetball.jpg',
  SQUASH: '/assets/activity/sports/b_squash.jpg',
  WATER_POLO: '/assets/activity/sports/b_water_polo.jpg',
  STRETCHING: '/assets/activity/sports/b_stretching.jpg',
  AMERICAN_FOOTBALL: '/assets/activity/sports/b_american_football.jpg',
  ARCHERY: '/assets/activity/sports/b_archery.jpg',
  VOLLEYBALL: '/assets/activity/sports/b_volleyball.jpg',
  RUGBY: '/assets/activity/sports/b_rugby.jpg',
  LACROSSE: '/assets/activity/sports/b_lacrosse.jpg',
  BARRE: '/assets/activity/sports/b_barre.jpg',
  SOFTBALL: '/assets/activity/sports/b_softball.jpg',
  ELLIPTICAL: '/assets/activity/sports/c_elliptical.jpg',
  ROWING: '/assets/activity/sports/c_rowing.jpg',
  KAYAKING: '/assets/activity/sports/c_kayaking.jpg',
  FISHING: '/assets/activity/sports/c_fishing.jpg',
  CANOEING: '/assets/activity/sports/c_canoeing.jpg',
  KICKBOXING: '/assets/activity/sports/d_kickboxing.jpg',
  FENCING: '/assets/activity/sports/d_fencing.jpg',
  SAILING: '/assets/activity/sports/d_sailing.jpg',
  WRESTLING: '/assets/activity/sports/d_wrestling.jpg',
  SNOWSHOEING: '/assets/activity/sports/d_snowshoeing.jpg',
  GOLF: '/assets/activity/sports/g_golf.jpg',
  HIIT: '/assets/activity/sports/h_hiits.jpg',
  HIITS: '/assets/activity/sports/h_hiits.jpg',
  HOCKEY: '/assets/activity/sports/k_hockey.jpg',
  SURFING: '/assets/activity/sports/l_surfing.jpg',
  SKIN_DIVING: '/assets/activity/sports/l_skin_diving.jpg',
  HOUSEWORK: '/assets/activity/sports/l_housework.jpg',
  SNORKELING: '/assets/activity/sports/l_snorkeling.jpg',
  CLIMBING: '/assets/activity/sports/l_climbing.jpg',
  STAIR_CLIMBING: '/assets/activity/sports/l_stair_climbing.jpg',
  CURLING: '/assets/activity/sports/m_curling.jpg',
  FRISBEE: '/assets/activity/sports/n_frisbee.jpg',
  TRAMPOLINE: '/assets/activity/sports/n_trampoline.jpg',
  PILATES: '/assets/activity/sports/p_pilates.jpg',
  TENNIS: '/assets/activity/sports/q_tennis.jpg',
  BOXING: '/assets/activity/sports/q_boxing.jpg',
  HUNTING: '/assets/activity/sports/s_hunting.jpg',
  GYMNASTICS: '/assets/activity/sports/t_gymnastics.jpg',
  SKATING_SPORTS: '/assets/activity/sports/t_skating_sports.jpg',
  SNOWMOBILING: '/assets/activity/sports/t_snowmobiling.jpg',
  WATER_FITNESS: '/assets/activity/sports/t_water_fitness.jpg',
  CROSS_COUNTRY_SKIING: '/assets/activity/sports/t_cross_country_skiing.jpg',
  DOWNHILL_SKIING: '/assets/activity/sports/t_downhill_skiing.jpg',
  SKATEBOARDING: '/assets/activity/sports/t_skateboarding.jpg',
  EQUESTRIAN_SPORTS: '/assets/activity/sports/t_equestrian_sports.jpg',
  TAI_CHI: '/assets/activity/sports/t_tai_chi.jpg',
  MEDITATION: '/assets/activity/sports/t_meditation.jpg',
  AEROBIC: '/assets/activity/sports/t_aerobic.jpg',
  ROLLER_SKATING: '/assets/activity/sports/t_roller_skating.jpg',
  WATER_SKIING: '/assets/activity/sports/t_water_skiing.jpg',
  MARTIAL_ARTS: '/assets/activity/sports/v_martial_arts.jpg',
  CORE_TRAINING: '/assets/activity/sports/x_core_training.jpg',
  SHOVELING_SNOW: '/assets/activity/sports/x_shoveling_snow.jpg',
};

export const ACTIVITY_CATEGORY_IMAGES: Record<ActivityCategory, string> = {
  'Đi bộ': '/assets/activity/sports/d_walking.jpg',
  'Chạy': '/assets/activity/running_track.jpg',
  'Đạp xe': '/assets/activity/cycling_track.jpg',
  'Bơi': '/assets/activity/sports/b_swimming.jpg',
  Gym: '/assets/activity/sports/t_weight_training.jpg',
  'Thân và tâm': '/assets/activity/yoga_practice.jpg',
  'Thể thao': '/assets/activity/badminton_court.jpg',
};

export function getActivityImage(
  code?: string,
  category?: ActivityCategory,
  customImage?: string
): string {
  if (customImage?.trim()) return customImage.trim();
  const normalizedCode = (code ?? '').trim().toUpperCase();
  if (normalizedCode && ACTIVITY_CODE_IMAGE_MAP[normalizedCode]) {
    return ACTIVITY_CODE_IMAGE_MAP[normalizedCode];
  }
  // Support frontend-style prefixed codes like "b_soccer" -> "SOCCER"
  const strippedCode = normalizedCode.replace(/^[A-Z]_/, '');
  if (strippedCode && ACTIVITY_CODE_IMAGE_MAP[strippedCode]) {
    return ACTIVITY_CODE_IMAGE_MAP[strippedCode];
  }
  if (category && ACTIVITY_CATEGORY_IMAGES[category]) {
    return ACTIVITY_CATEGORY_IMAGES[category];
  }
  return '/assets/activity/sports/w_workout.jpg';
}
