import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 2: 신체 기록 등록 · 변화 분석 · 나의 기록실', () => {
  test('신체 기록을 입력·저장하고 분석 페이지로 이동한다', async ({ page }) => {
    await installAuthenticatedSession(page);

    let savedPayload: Record<string, unknown> | null = null;
    page.on('dialog', (dialog) => void dialog.accept());

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/body-records/1', async (route) => {
      savedPayload = route.request().postDataJSON() as Record<string, unknown>;
      await fulfillJson(route, { id: 101, ...savedPayload });
    });
    await page.route('**/api/mypage/1/trends**', async (route) => {
      await fulfillJson(route, {
        weightTrend: [
          ['2026-05-01', 72.0],
          ['2026-05-09', 70.5],
        ],
        bodyFatTrend: [
          ['2026-05-01', 19.2],
          ['2026-05-09', 18.4],
        ],
        muscleMassTrend: [
          ['2026-05-01', 33.1],
          ['2026-05-09', 33.8],
        ],
      });
    });

    await page.goto('/#/body-records/new');

    await page.locator('input[name="weight"]').fill('70.5');
    await page.locator('input[name="bodyFatPercentage"]').fill('18.4');
    await page.locator('input[name="muscleMass"]').fill('33.8');
    await page.getByRole('button', { name: /저장/ }).click();

    await expect(page).toHaveURL(/#\/analytics\/body/);
    expect(savedPayload).toMatchObject({
      weight: 70.5,
      bodyFatPercentage: 18.4,
      muscleMass: 33.8,
    });
    await expect(page.getByText('70.5kg', { exact: true })).toBeVisible();
    await expect(page.getByText('33.8kg', { exact: true })).toBeVisible();
  });

  test('나의 기록실에서 PR, 연속 스트릭, 누적 통계를 확인한다', async ({ page }) => {
    await installAuthenticatedSession(page);

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/mypage/1/records-room', async (route) => {
      await fulfillJson(route, {
        pr: {
          maxVolume: { workoutType: '바벨 스쿼트', volume: 4800, date: '2026-05-08' },
          maxReps: { workoutType: '푸시업', reps: 35, sets: 4, date: '2026-05-07' },
          longestDuration: { workoutType: '러닝', minutes: 65, date: '2026-05-06' },
        },
        streak: { current: 5, longest: 14 },
        cumulative: {
          totalCalories: 12450,
          totalVolume: 38200,
          totalWorkouts: 28,
          totalMinutes: 1420,
        },
      });
    });

    await page.goto('/#/records-room');

    await expect(page.getByRole('heading', { name: '나의 기록실' })).toBeVisible();
    await expect(page.getByText('바벨 스쿼트')).toBeVisible();
    await expect(page.getByText('4,800 kg')).toBeVisible();
    await expect(page.getByText('12,450 kcal')).toBeVisible();
    await expect(page.getByText('28회')).toBeVisible();
  });
});
