import { describe, expect, it } from 'vitest';

import {
  calculateBmr,
  calculateCaloriesFromMets,
  calculateCaloriesPerMinute,
  calculateNetCaloriesFromMets,
  getIntensityFromMets,
  getMetsRangeByIntensity,
} from './calorieCalculator';

describe('calorieCalculator (Mifflin-St Jeor + personalized MET)', () => {
  const male30 = { weight: 70, height: 175, age: 30, gender: 'male' as const };
  const female30 = { weight: 55, height: 160, age: 30, gender: 'female' as const };
  const male60 = { weight: 70, height: 175, age: 60, gender: 'male' as const };

  it('calculates Mifflin-St Jeor BMR accurately for male and female', () => {
    expect(calculateBmr(male30)).toBeCloseTo(1648.75, 2);
    expect(calculateBmr(female30)).toBeCloseTo(1239, 2);
  });

  it('reflects age, gender, height, and weight in MET calorie expenditure', () => {
    const youngMaleKcal = calculateCaloriesFromMets(5, 60, male30);
    const olderMaleKcal = calculateCaloriesFromMets(5, 60, male60);
    const femaleKcal = calculateCaloriesFromMets(5, 60, female30);

    expect(youngMaleKcal).toBe(343);
    expect(olderMaleKcal).toBe(312);
    expect(femaleKcal).toBe(258);
    expect(youngMaleKcal).toBeGreaterThan(olderMaleKcal);
    expect(youngMaleKcal).toBeGreaterThan(femaleKcal);
  });

  it('calculates net exercise calories excluding resting 1 MET', () => {
    const gross = calculateCaloriesFromMets(5, 60, male30);
    const net = calculateNetCaloriesFromMets(5, 60, male30);

    expect(net).toBe(275);
    expect(net).toBeLessThan(gross);
    expect(calculateNetCaloriesFromMets(1, 60, male30)).toBe(0);
  });

  it('calculates realistic per-minute calories and handles invalid inputs safely', () => {
    expect(calculateCaloriesPerMinute(5, male30)).toBe(5.7);
    expect(calculateCaloriesFromMets(0, 30, male30)).toBe(0);
    expect(calculateCaloriesFromMets(5, 0, male30)).toBe(0);
    expect(calculateBmr({ weight: 0, height: 175, age: 30, gender: 'male' })).toBe(0);
  });

  it('classifies intensity levels from MET values', () => {
    expect(getIntensityFromMets(2.5)).toBe('LOW');
    expect(getIntensityFromMets(4.5)).toBe('MEDIUM');
    expect(getIntensityFromMets(8.0)).toBe('HIGH');
    expect(getMetsRangeByIntensity('high')).toEqual({ min: 6.0, max: 12.0 });
  });
});
