import { expect, test, type Route } from '@playwright/test';

import { defaultUserProfile, installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 5: 관리자 권한 제어 (상담 관리 RBAC)', () => {
  test('일반 사용자는 관리자 상담 대시보드 접근 시 메인으로 리다이렉트된다', async ({ page }) => {
    await installAuthenticatedSession(page, {
      ...defaultUserProfile,
      role: 'ROLE_USER',
    });

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/dashboard/data', async (route) => {
      await fulfillJson(route, {
        success: true,
        data: {
          goal: { title: '주간 목표', subtitle: '유지', current: 1, total: 3, progress: 33 },
          stats: {
            time: '1시간',
            calories: '400 kcal',
            caloriesComparison: '+100 kcal',
            volume: '3.0 ton',
            count: '1회',
            comparison: '+10분',
            chartData: [],
          },
          recommendation: null,
        },
      });
    });

    await page.goto('/#/chat-dashboard');

    await expect(page).toHaveURL(/#\/$/);
  });

  test('관리자 계정은 상담 관리 대시보드에 정상 진입한다', async ({ page }) => {
    await installAuthenticatedSession(page, {
      ...defaultUserProfile,
      id: 99,
      email: 'admin@fitmate.test',
      name: 'FitMate Admin',
      role: 'ROLE_ADMIN',
    });

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });

    await page.goto('/#/chat-dashboard');

    await expect(page).toHaveURL(/#\/chat-dashboard/);
    await expect(page.getByText(/상담|관리자/).first()).toBeVisible();
  });
});
