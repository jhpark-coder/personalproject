import { expect, test, type Route } from '@playwright/test';

import { installAuthenticatedSession } from './support/session';

const fulfillJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

test.describe('시나리오 1: 대시보드 · 운동 정보 검색 및 필터 탐색', () => {
  test('대시보드에서 주간 운동 요약과 목표를 확인한다', async ({ page }) => {
    await installAuthenticatedSession(page);

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 2 });
    });

    await page.route('**/api/dashboard/data', async (route) => {
      await fulfillJson(route, {
        success: true,
        data: {
          goal: {
            title: '이번 주 4회 운동 달성',
            subtitle: '근력 + 유산소 균형 루틴',
            current: 3,
            total: 4,
            progress: 75,
          },
          stats: {
            time: '3시간 20분',
            calories: '1.8k kcal',
            caloriesComparison: '+350 kcal',
            volume: '14.2 ton',
            count: '3회',
            comparison: '+40분',
            chartData: [
              { week: '1주차', value: 120 },
              { week: '2주차', value: 160 },
              { week: '3주차', value: 200 },
            ],
          },
          recommendation: {
            title: '하체 근력 보강 추천',
            description: '이번 주 하체 비중이 낮아 스쿼트 3세트를 추천합니다.',
            icon: 'dumbbell',
            tooltip: '최근 7일 기록 기반 추천',
          },
        },
      });
    });

    await page.goto('/#/');

    await expect(page.getByText('3시간 20분')).toBeVisible();
    await expect(page.getByText('1.8k kcal')).toBeVisible();
    await expect(page.getByText('이번 주 4회 운동 달성')).toBeVisible();
    await expect(page.getByText('하체 근력 보강 추천')).toBeVisible();
    await expect(page.getByRole('button', { name: /AI 모션 코치/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /식단 기록/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /신체 기록/ })).toBeVisible();
  });

  test('운동 정보 페이지에서 키워드 검색으로 스쿼트를 조회한다', async ({ page }) => {
    await installAuthenticatedSession(page);

    const allExercises = [
      {
        id: 1,
        name: '바벨 스쿼트',
        koreanName: '바벨 스쿼트',
        description: '하체 전반을 강화하는 대표 복합 운동입니다.',
        category: '하체',
        muscleGroup: '대퇴사두근',
        equipment: ['Barbell'],
        muscles: ['Quadriceps'],
        musclesSecondary: ['Gluteus maximus'],
        mets: 6.0,
        intensity: 'HIGH',
      },
      {
        id: 2,
        name: '푸시업',
        koreanName: '푸시업',
        description: '가슴과 삼두를 단련하는 맨몸 상체 운동입니다.',
        category: '가슴',
        muscleGroup: '대흉근',
        equipment: ['Bodyweight'],
        muscles: ['Pectoralis major'],
        musclesSecondary: ['Triceps brachii'],
        mets: 4.5,
        intensity: 'MEDIUM',
      },
    ];

    await page.route('**/api/notifications/user/*/unread-count', async (route) => {
      await fulfillJson(route, { unreadCount: 0 });
    });
    await page.route('**/api/exercise-information/muscles', async (route) => {
      await fulfillJson(route, ['Quadriceps', 'Pectoralis major']);
    });
    await page.route('**/api/exercise-information/categories', async (route) => {
      await fulfillJson(route, ['하체', '가슴']);
    });
    await page.route(/\/api\/exercise-information(\?.*)?$/, async (route) => {
      const url = new URL(route.request().url());
      const keyword = (url.searchParams.get('keyword') || '').trim();
      const filtered = keyword
        ? allExercises.filter(
            (ex) =>
              ex.koreanName.includes(keyword) ||
              ex.name.toLowerCase().includes(keyword.toLowerCase()),
          )
        : allExercises;

      await fulfillJson(route, {
        content: filtered,
        totalElements: filtered.length,
        totalPages: 1,
        currentPage: 0,
        size: 10,
        hasNext: false,
        hasPrevious: false,
      });
    });

    await page.goto('/#/programs');

    await expect(page.getByText('바벨 스쿼트')).toBeVisible();
    await expect(page.getByText('푸시업')).toBeVisible();

    const searchInput = page.locator('input[placeholder*="검색"]').first();
    await searchInput.fill('스쿼트');
    await searchInput.press('Enter');

    await expect(page.getByText('바벨 스쿼트')).toBeVisible();
    await expect(page.getByText('푸시업')).toHaveCount(0);
  });
});
