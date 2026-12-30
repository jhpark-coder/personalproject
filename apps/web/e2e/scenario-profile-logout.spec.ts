import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 4: 마이페이지 · 로그아웃 세션 초기화 및 재접근 차단', () => {
  test('마이페이지에서 로그아웃하면 세션이 초기화되고 보호 페이지 재접근이 차단된다', async ({
    page,
  }) => {
    await installAuthenticatedSession(page);

    let loggedOut = false;

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/mypage/1/workouts**', async (route) => {
      await fulfillJson(route, {
        workouts: [
          {
            id: 1,
            workoutType: '벤치프레스',
            workoutDate: '2026-05-08',
            duration: 45,
            calories: 320,
          },
        ],
      });
    });
    await page.route('**/api/auth/logout', async (route) => {
      loggedOut = true;
      await fulfillJson(route, { success: true });
    });
    await page.route('**/api/auth/profile', async (route) => {
      if (loggedOut) {
        await fulfillJson(route, { success: false, message: 'Unauthorized' }, 401);
        return;
      }
      await fulfillJson(route, {
        success: true,
        user: {
          id: 1,
          email: 'member@fitmate.test',
          name: 'FitMate Member',
          provider: 'local',
          role: 'ROLE_USER',
          height: '175',
          weight: '70',
          age: '29',
          gender: 'male',
        },
      });
    });

    await page.goto('/#/profile');

    await expect(page.getByRole('heading', { name: '내 프로필' })).toBeVisible();
    await expect(page.getByText('FitMate Member')).toBeVisible();
    await expect(page.getByText('기초대사량(BMR) · 일일 권장 칼로리')).toBeVisible();
    await expect(page.getByText('Mifflin-St Jeor')).toBeVisible();
    await expect(page.getByText('1,654')).toBeVisible();
    await expect(page.getByText('2,564 kcal')).toBeVisible();
    await expect(page.getByText('벤치프레스')).toBeVisible();

    await page.getByRole('button', { name: /로그아웃/ }).click();
    await expect(page).toHaveURL(/#\/login/);

    const authSessionAfterLogout = await page.evaluate(() =>
      window.localStorage.getItem('authSession'),
    );
    expect(authSessionAfterLogout).toBeNull();

    await page.goto('/#/');
    await expect(page).toHaveURL(/#\/login/);
  });
});
