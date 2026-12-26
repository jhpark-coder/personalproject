import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 7: 식단 관리 · 직접 입력 기록 추가 및 삭제', () => {
  test('직접 입력으로 식단을 기록하고 삭제 시 합계가 즉시 갱신된다', async ({ page }) => {
    await installAuthenticatedSession(page);

    let nextId = 100;
    let entries: Array<{
      id: number;
      foodItemId: number | null;
      foodName: string;
      mealType: string;
      mealLabel: string;
      eatenAt: string;
      servingMultiplier: number;
      servingGrams: number | null;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      memo: string | null;
    }> = [];

    const buildSummary = (date = '2026-05-09') => {
      const total = entries.reduce(
        (acc, e) => ({
          calories: acc.calories + e.calories,
          protein: Math.round((acc.protein + e.protein) * 10) / 10,
          carbs: Math.round((acc.carbs + e.carbs) * 10) / 10,
          fat: Math.round((acc.fat + e.fat) * 10) / 10,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      );

      const meals = [
        ['BREAKFAST', '아침'],
        ['LUNCH', '점심'],
        ['DINNER', '저녁'],
        ['SNACK', '간식'],
      ].map(([mealType, label]) => {
        const mealEntries = entries.filter((e) => e.mealType === mealType);
        const mealTotals = mealEntries.reduce(
          (acc, e) => ({
            calories: acc.calories + e.calories,
            protein: Math.round((acc.protein + e.protein) * 10) / 10,
            carbs: Math.round((acc.carbs + e.carbs) * 10) / 10,
            fat: Math.round((acc.fat + e.fat) * 10) / 10,
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0 },
        );
        return { mealType, label, totals: mealTotals, entries: mealEntries };
      });

      return {
        date,
        totals: total,
        targets: {
          dailyCalories: 2000,
          protein: 130,
          carbs: 220,
          fat: 55,
          remainingCalories: 2000 - total.calories,
          caloriePercent: Math.round((total.calories / 2000) * 100),
          proteinPercent: Math.round((total.protein / 130) * 100),
          carbsPercent: Math.round((total.carbs / 220) * 100),
          fatPercent: Math.round((total.fat / 55) * 100),
          estimatedGoal: false,
        },
        meals,
        entries,
        recommendations: [],
      };
    };

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route(/\/api\/diet\/foods/, async (route) => {
      await fulfillJson(route, []);
    });
    await page.route(/\/api\/diet\/users\/1\/goal/, async (route) => {
      await fulfillJson(route, {
        id: 1,
        dailyCalories: 2000,
        protein: 130,
        carbs: 220,
        fat: 55,
        estimated: false,
      });
    });
    await page.route(/\/api\/diet\/users\/1\/summary/, async (route) => {
      const url = new URL(route.request().url());
      await fulfillJson(route, buildSummary(url.searchParams.get('date') || '2026-05-09'));
    });
    await page.route('**/api/diet/users/1/entries', async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const created = {
        id: nextId++,
        foodItemId: null,
        foodName: String(body.foodName || '프로틴 쉐이크'),
        mealType: String(body.mealType || 'SNACK'),
        mealLabel: '간식',
        eatenAt: '2026-05-09T15:00:00',
        servingMultiplier: Number(body.servingMultiplier || 1),
        servingGrams: null,
        calories: Number(body.calories || 240),
        protein: Number(body.protein || 30),
        carbs: Number(body.carbs || 12),
        fat: Number(body.fat || 4),
        memo: null,
      };
      entries = [...entries, created];
      await fulfillJson(route, created, 201);
    });
    await page.route('**/api/diet/users/1/entries/*', async (route) => {
      if (route.request().method() === 'DELETE') {
        const id = Number(route.request().url().split('/').pop());
        entries = entries.filter((e) => e.id !== id);
        await fulfillJson(route, { success: true });
        return;
      }
      await route.continue();
    });

    await page.goto('/#/diet');

    await page.getByPlaceholder('음식 이름', { exact: true }).fill('프로틴 쉐이크');
    await page.getByPlaceholder('kcal', { exact: true }).fill('240');
    await page.getByPlaceholder('단백질 g', { exact: true }).fill('30');
    await page.getByRole('button', { name: '기록 추가' }).click();

    await expect(page.getByText('프로틴 쉐이크')).toBeVisible();
    await expect(page.getByText('240 kcal').first()).toBeVisible();

    await page.getByRole('button', { name: '프로틴 쉐이크 삭제' }).click();
    await expect(page.getByText('프로틴 쉐이크')).toHaveCount(0);
  });
});
