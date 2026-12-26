import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 6: 운동 통계 분석 · 종목/난이도 분포 확인', () => {
  test('운동 통계 페이지에서 최근 운동 요약과 종목별·난이도별 통계를 확인한다', async ({
    page,
  }) => {
    await installAuthenticatedSession(page);

    const today = new Date();
    const ymd = (offsetDays: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - offsetDays);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/mypage/1/dashboard', async (route) => {
      await fulfillJson(route, {
        recentWorkouts: [
          {
            id: 1,
            workoutDate: ymd(0),
            workoutType: '웨이트',
            duration: 60,
            calories: 420,
            intensity: 8,
            difficulty: 'HARD',
          },
          {
            id: 2,
            workoutDate: ymd(1),
            workoutType: '유산소',
            duration: 40,
            calories: 380,
            intensity: 7,
            difficulty: 'MODERATE',
          },
        ],
        monthlyWorkoutStats: [
          ['2026-04', 12, 50, 400],
          ['2026-05', 16, 55, 430],
        ],
        difficultyDistribution: [
          ['HARD', 6],
          ['MODERATE', 8],
          ['EASY', 2],
        ],
        workoutTypeStats: [
          ['웨이트', 10, 58, 410],
          ['유산소', 6, 42, 360],
        ],
      });
    });

    await page.goto('/#/analytics/stats');

    await expect(page.getByRole('heading', { name: '운동 통계' })).toBeVisible();
    await expect(page.getByText('50분', { exact: true })).toBeVisible();
    await expect(page.getByText('800', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '운동 종류별 통계' })).toBeVisible();
    await expect(page.getByText('60분 · 420kcal · 난이도: HARD')).toBeVisible();
  });
});
