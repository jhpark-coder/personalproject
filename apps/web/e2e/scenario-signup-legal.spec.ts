import { expect, test } from '@playwright/test';

import { attachLiveScreencastIfEnabled } from './support/liveScreencast';

test.describe('시나리오 9: 회원가입 화면 · 이용약관 · 개인정보 · 데이터 권리 페이지', () => {
  test('회원가입에서 이용약관 → 개인정보 처리방침 → 데이터 권리 페이지를 순회한다', async ({
    page,
  }) => {
    await attachLiveScreencastIfEnabled(page);

    await page.goto('/#/signup');
    await expect(page.getByRole('heading', { name: /회원가입/ }).first()).toBeVisible();

    await page.goto('/#/terms');
    await expect(page.getByRole('heading', { name: 'FitMate 이용약관' })).toBeVisible();

    await page.getByRole('link', { name: '개인정보 처리방침' }).click();
    await expect(page.getByRole('heading', { name: 'FitMate 개인정보 처리방침' })).toBeVisible();

    await page.getByRole('link', { name: '데이터 및 계정 권리 요청' }).click();
    await expect(page.getByRole('heading', { name: '데이터 및 계정 권리 요청' })).toBeVisible();
  });
});
