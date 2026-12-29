// Mifflin-St Jeor (1990) BMR 기반 개인화 MET 칼로리 계산 유틸리티
// 참고:
// - Mifflin MD et al., Am J Clin Nutr. 1990;51(2):241-247 (BMR)
// - Ainsworth BE et al., Med Sci Sports Exerc. 2011;43(8):1575-1581 (Compendium of Physical Activities)

export interface UserInfo {
  weight: number; // kg
  height: number; // cm
  age: number;
  gender: 'male' | 'female';
}

const MINUTES_PER_DAY = 1440;

/**
 * Mifflin-St Jeor (1990) 공식으로 1일 기초대사량(BMR, kcal/day)을 계산합니다.
 * - 남성: 10×체중(kg) + 6.25×키(cm) - 5×나이 + 5
 * - 여성: 10×체중(kg) + 6.25×키(cm) - 5×나이 - 161
 */
export const calculateBmr = (userInfo: UserInfo): number => {
  const weight = Number(userInfo.weight);
  const height = Number(userInfo.height);
  const age = Number(userInfo.age);

  if (!Number.isFinite(weight) || weight <= 0) {
    return 0;
  }

  // 키/나이가 유효하지 않으면 ACSM 표준 안정시 대사량(3.5 mL O2/kg/min ≈ 0.0175 kcal/kg/min)으로 안전 폴백
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(age) || age <= 0) {
    return (3.5 * weight / 200) * MINUTES_PER_DAY;
  }

  const genderOffset = userInfo.gender === 'female' ? -161 : 5;
  const bmr = 10 * weight + 6.25 * height - 5 * age + genderOffset;
  return Math.max(0, bmr);
};

/**
 * 개인 안정시 분당 대사량(1 MET, kcal/min)을 반환합니다.
 */
const getRestingKcalPerMinute = (userInfo: UserInfo): number => {
  const bmr = calculateBmr(userInfo);
  return bmr / MINUTES_PER_DAY;
};

/**
 * 개인화 BMR 보정 MET를 사용하여 총 소모 칼로리(Gross kcal)를 계산합니다.
 * 공식: MET × (BMR / 1440) × 운동시간(분)
 *
 * @param mets Compendium MET 값
 * @param duration 운동 시간 (분)
 * @param userInfo 사용자 신체 정보 (체중, 키, 나이, 성별)
 * @returns 총 소모 칼로리 (kcal)
 */
export const calculateCaloriesFromMets = (
  mets: number,
  duration: number,
  userInfo: UserInfo,
): number => {
  if (!Number.isFinite(mets) || mets <= 0 || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }

  const calories = mets * getRestingKcalPerMinute(userInfo) * duration;
  return Math.round(calories);
};

/**
 * 안정시 대사량(1 MET)을 제외한 순수 운동 소모 칼로리(Net kcal)를 계산합니다.
 * 공식: max(0, MET - 1) × (BMR / 1440) × 운동시간(분)
 */
export const calculateNetCaloriesFromMets = (
  mets: number,
  duration: number,
  userInfo: UserInfo,
): number => {
  if (!Number.isFinite(mets) || mets <= 1 || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }

  const netCalories = (mets - 1) * getRestingKcalPerMinute(userInfo) * duration;
  return Math.round(netCalories);
};

/**
 * 분당 총 칼로리 소모량(kcal/min)을 계산합니다.
 * @param mets Compendium MET 값
 * @param userInfo 사용자 신체 정보
 * @returns 분당 칼로리 소모량 (kcal/min, 소수점 첫째자리)
 */
export const calculateCaloriesPerMinute = (
  mets: number,
  userInfo: UserInfo,
): number => {
  if (!Number.isFinite(mets) || mets <= 0) {
    return 0;
  }

  const caloriesPerMinute = mets * getRestingKcalPerMinute(userInfo);
  return Math.round(caloriesPerMinute * 10) / 10;
};

/**
 * 운동 강도에 따른 MET 값 범위를 반환합니다.
 * @param intensity 운동 강도
 * @returns MET 값 범위
 */
export const getMetsRangeByIntensity = (intensity: string): { min: number; max: number } => {
  switch (intensity.toLowerCase()) {
    case 'low':
      return { min: 1.0, max: 3.0 };
    case 'medium':
      return { min: 3.0, max: 6.0 };
    case 'high':
      return { min: 6.0, max: 12.0 };
    default:
      return { min: 3.0, max: 6.0 };
  }
};

/**
 * MET 값을 운동 강도로 변환합니다.
 * @param mets MET 값
 * @returns 운동 강도
 */
export const getIntensityFromMets = (mets: number): string => {
  if (mets < 3.0) return 'LOW';
  if (mets < 6.0) return 'MEDIUM';
  return 'HIGH';
};
