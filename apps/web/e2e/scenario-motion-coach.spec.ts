import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';
import { installSpeechSynthesisMock } from './support/browserMocks';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 10: 모션 코치 · 음성 안내 토글 및 운영 디버그 UI 비노출', () => {
  test('모션 코치 화면에서 음성 안내를 토글하고 운영 빌드에서 디버그 로그가 숨겨졌는지 확인한다', async ({
    page,
  }) => {
    await installAuthenticatedSession(page);
    await installSpeechSynthesisMock(page);

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    // MediaPipe CDN 외부 요청 차단 (오프라인 E2E 안정성)
    await page.route('https://cdn.jsdelivr.net/**', async (route) => {
      await route.abort();
    });

    await page.goto('/#/motion');

    await expect(page.getByText('운동 분석')).toBeVisible();
    await expect(page.getByText('음성 안내', { exact: true })).toBeVisible();
    await expect(page.getByText('운동 시간')).toBeVisible();
    await expect(page.getByText('예상 소모')).toBeVisible();
    await expect(page.getByRole('button', { name: '운동 기록 저장' })).toBeDisabled();
    await expect(page.getByRole('button', { name: '초기화' })).toBeVisible();

    const voiceToggle = page.getByRole('button', { name: /음성 안내 (켜짐|꺼짐)/ });
    await expect(voiceToggle).toBeVisible();
    const beforeLabel = await voiceToggle.textContent();
    await voiceToggle.click();
    const afterLabel = await voiceToggle.textContent();
    expect(afterLabel).not.toEqual(beforeLabel);

    // 운영 빌드에서는 디버그 로그 버튼이 노출되지 않아야 함
    await expect(page.getByRole('button', { name: '로그 열기' })).toHaveCount(0);
  });
});
