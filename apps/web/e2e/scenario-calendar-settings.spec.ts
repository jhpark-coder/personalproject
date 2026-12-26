import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession, mockCalendarApis } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 3: 캘린더 일정 조회 · 설정 Google Calendar 연동 관리', () => {
  test('캘린더 페이지에서 연동 상태와 월간 캘린더를 확인한다', async ({ page }) => {
    await installAuthenticatedSession(page);
    await mockCalendarApis(page, false);

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });

    await page.goto('/#/calendar');

    await expect(page.getByRole('heading', { name: /캘린더/ }).first()).toBeVisible();
    await expect(page.getByText('일').first()).toBeVisible();
    await expect(page.getByText('토').first()).toBeVisible();
  });

  test('설정 페이지에서 연동된 Google Calendar를 해제한다', async ({ page }) => {
    await installAuthenticatedSession(page);

    let connected = true;

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/calendar/status', async (route) => {
      await fulfillJson(route, {
        success: true,
        status: {
          connected,
          provider: 'google',
          lastSync: connected ? '2026-05-09 10:00' : null,
        },
      });
    });
    await page.route('**/api/calendar/disconnect', async (route) => {
      connected = false;
      await fulfillJson(route, { success: true });
    });

    await page.goto('/#/settings');

    await expect(page.getByText('구글 캘린더가 연동되어 있습니다.')).toBeVisible();
    await page.getByRole('button', { name: '연동 해제' }).click();
    await expect(page.getByText('구글 캘린더가 연동되어 있지 않습니다.')).toBeVisible();
  });
});
