import { expect, test, type Route } from '@playwright/test';

import { defaultUserProfile, installAuthenticatedSession } from './support/session';
import { installNotificationMock } from './support/browserMocks';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 8: 알림 센터 · 읽음 처리 · 관리자 전체 브로드캐스트', () => {
  test('일반 사용자가 알림을 확인하고 모두 읽음 처리한다', async ({ page }) => {
    await installAuthenticatedSession(page);
    await installNotificationMock(page, { permission: 'denied' });

    let items = [
      {
        _id: 'n-1',
        senderUserId: 99,
        targetUserId: 1,
        message: '오늘 하체 루틴 예정일입니다!',
        type: 'workout_reminder',
        category: 'ADMIN',
        isRead: false,
        createdAt: '2026-05-09T09:00:00.000Z',
      },
      {
        _id: 'n-2',
        senderUserId: 99,
        targetUserId: 1,
        message: '주간 운동 리포트가 도착했습니다.',
        type: 'weekly_report',
        category: 'ADMIN',
        isRead: false,
        createdAt: '2026-05-09T08:00:00.000Z',
      },
    ];

    await page.route('**/api/notifications/user/1/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: items.filter((i) => !i.isRead).length });
    });
    await page.route('**/api/notifications/user/1', async (route) => {
      await fulfillJson(route, { notifications: items });
    });
    await page.route('**/api/notifications/*/read', async (route) => {
      const id = route.request().url().split('/').slice(-2)[0];
      items = items.map((i) => (i._id === id ? { ...i, isRead: true } : i));
      await fulfillJson(route, { success: true });
    });

    await page.goto('/#/notifications');

    await expect(page.getByText('오늘 하체 루틴 예정일입니다!')).toBeVisible();
    await expect(page.getByText('주간 운동 리포트가 도착했습니다.')).toBeVisible();

    await page.getByRole('button', { name: '모든 알림 읽음 처리' }).click();
    await expect.poll(() => items.every((i) => i.isRead)).toBe(true);
  });

  test('관리자가 전체 사용자에게 단건 broadcast API로 공지 알림을 발송한다', async ({
    page,
  }) => {
    await installAuthenticatedSession(page, {
      ...defaultUserProfile,
      id: 99,
      email: 'admin@fitmate.test',
      name: 'FitMate Admin',
      role: 'ROLE_ADMIN',
    });
    await installNotificationMock(page, { permission: 'denied' });

    let broadcastPayload: Record<string, unknown> | null = null;
    page.on('dialog', (dialog) => void dialog.accept());

    await page.route('**/api/notifications/user/99/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/notifications/user/99', async (route) => {
      await fulfillJson(route, { notifications: [] });
    });
    await page.route('**/api/users/ids', async (route) => {
      await fulfillJson(route, [{ id: 1 }, { id: 2 }, { id: 3 }]);
    });
    await page.route('**/api/notifications/broadcast', async (route) => {
      broadcastPayload = route.request().postDataJSON() as Record<string, unknown>;
      await fulfillJson(route, { success: true });
    });

    await page.goto('/#/notifications');

    await page.getByPlaceholder('메시지 입력').fill('정기 점검 안내: 내일 새벽 2시~3시');
    await page.getByRole('button', { name: '전체 발송' }).click();

    await expect.poll(() => broadcastPayload).not.toBeNull();
    expect(broadcastPayload).toMatchObject({
      senderUserId: 99,
      targetUserIds: [1, 2, 3],
      message: '정기 점검 안내: 내일 새벽 2시~3시',
      category: 'ADMIN',
    });
  });
});
