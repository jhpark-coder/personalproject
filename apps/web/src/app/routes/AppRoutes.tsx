import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AuthGuard from '../../components/AuthGuard';
import { LoadingState } from '../../components/ui/feedback';
import LoginPage from '../../features/auth/pages/LoginPage';
import OAuthCallbackPage from '../../features/auth/pages/OAuthCallbackPage';
import SignupPage from '../../features/auth/pages/SignupPage';
import DashboardPage from '../../features/dashboard/pages/DashboardPage';

const BodyAnalyticsPage = lazy(() => import('../../features/analytics/pages/BodyAnalyticsPage'));
const WorkoutStatsPage = lazy(() => import('../../features/analytics/pages/WorkoutStatsPage'));
const CalendarPage = lazy(() => import('../../features/calendar/pages/CalendarPage'));
const ChatPage = lazy(() => import('../../features/chat/pages/ChatPage'));
const ChatDashboardPage = lazy(() => import('../../features/chat/pages/ChatDashboardPage'));
const ChatStatsPage = lazy(() => import('../../features/chat/pages/ChatStatsPage'));
const PrivacyPage = lazy(() => import('../../features/legal/pages/PrivacyPage'));
const TermsPage = lazy(() => import('../../features/legal/pages/TermsPage'));
const DataRightsPage = lazy(() => import('../../features/legal/pages/DataRightsPage'));
const DietPage = lazy(() => import('../../features/diet/pages/DietPage'));
const MotionCoachPage = lazy(() => import('../../features/motion/pages/MotionCoachPage'));
const PoseDetectorPage = lazy(() => import('../../features/motion/pages/PoseDetectorPage'));
const NotificationCenterPage = lazy(
  () => import('../../features/notifications/pages/NotificationCenterPage'),
);
const OnboardingBasicInfoPage = lazy(
  () => import('../../features/onboarding/pages/OnboardingBasicInfoPage'),
);
const OnboardingCompletePage = lazy(
  () => import('../../features/onboarding/pages/OnboardingCompletePage'),
);
const OnboardingExperiencePage = lazy(
  () => import('../../features/onboarding/pages/OnboardingExperiencePage'),
);
const OnboardingGoalPage = lazy(
  () => import('../../features/onboarding/pages/OnboardingGoalPage'),
);
const BodyRecordFormPage = lazy(() => import('../../features/profile/pages/BodyRecordFormPage'));
const ProfilePage = lazy(() => import('../../features/profile/pages/ProfilePage'));
const RecordsRoomPage = lazy(() => import('../../features/profile/pages/RecordsRoomPage'));
const SettingsPage = lazy(() => import('../../features/settings/pages/SettingsPage'));
const ExerciseTestPage = lazy(() => import('../../features/support/pages/ExerciseTestPage'));
const MotionSpeechHarnessPage = lazy(
  () => import('../../features/support/pages/MotionSpeechHarnessPage'),
);
const ExerciseInformationPage = lazy(
  () => import('../../features/workout/pages/ExerciseInformationPage'),
);
const WorkoutDetailPage = lazy(() => import('../../features/workout/pages/WorkoutDetailPage'));

const enableTestRoutes =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_ROUTES === 'true';

const publicRoutePrefixes = [
  '/login',
  '/signup',
  '/terms',
  '/privacy',
  '/data-rights',
  '/auth/callback',
  '/onboarding/experience',
  '/onboarding/goal',
  '/onboarding/basic-info',
  '/onboarding/complete',
  '/support/motion-speech',
];

const RouteFallback = () => (
  <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
    <LoadingState title="화면을 불러오는 중입니다." />
  </div>
);

export default function AppRoutes() {
  const location = useLocation();
  const isPublicRoute = publicRoutePrefixes.some((prefix) => location.pathname.startsWith(prefix));

  return (
    <div className={`container ${isPublicRoute ? 'no-sidebar' : ''}`}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/data-rights" element={<DataRightsPage />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
          <Route path="/onboarding/experience" element={<OnboardingExperiencePage />} />
          <Route path="/onboarding/goal" element={<OnboardingGoalPage />} />
          <Route path="/onboarding/basic-info" element={<OnboardingBasicInfoPage />} />
          <Route path="/onboarding/complete" element={<OnboardingCompletePage />} />

          <Route path="/" element={<AuthGuard requireAuth={true}><DashboardPage /></AuthGuard>} />
          <Route path="/chat" element={<AuthGuard requireAuth={true}><ChatPage /></AuthGuard>} />
          <Route path="/motion" element={<AuthGuard requireAuth={true}><MotionCoachPage /></AuthGuard>} />
          <Route path="/diet" element={<AuthGuard requireAuth={true}><DietPage /></AuthGuard>} />
          <Route
            path="/chat-dashboard"
            element={
              <AuthGuard requireAuth={true} requireAdmin={true}>
                <ChatDashboardPage />
              </AuthGuard>
            }
          />
          <Route
            path="/chat-stats"
            element={<AuthGuard requireAuth={true} requireAdmin={true}><ChatStatsPage /></AuthGuard>}
          />
          <Route path="/pose-detector" element={<AuthGuard requireAuth={true}><PoseDetectorPage /></AuthGuard>} />
          <Route path="/programs" element={<AuthGuard requireAuth={true}><ExerciseInformationPage /></AuthGuard>} />
          <Route path="/programs/:id" element={<AuthGuard requireAuth={true}><WorkoutDetailPage /></AuthGuard>} />
          <Route path="/analytics/body" element={<AuthGuard requireAuth={true}><BodyAnalyticsPage /></AuthGuard>} />
          <Route path="/analytics/stats" element={<AuthGuard requireAuth={true}><WorkoutStatsPage /></AuthGuard>} />
          <Route path="/profile" element={<AuthGuard requireAuth={true}><ProfilePage /></AuthGuard>} />
          <Route path="/settings" element={<AuthGuard requireAuth={true}><SettingsPage /></AuthGuard>} />
          <Route path="/calendar" element={<AuthGuard requireAuth={true}><CalendarPage /></AuthGuard>} />
          <Route path="/records-room" element={<AuthGuard requireAuth={true}><RecordsRoomPage /></AuthGuard>} />
          <Route path="/body-records/new" element={<AuthGuard requireAuth={true}><BodyRecordFormPage /></AuthGuard>} />
          <Route path="/notifications" element={<AuthGuard requireAuth={true}><NotificationCenterPage /></AuthGuard>} />
          {enableTestRoutes && (
            <>
              <Route path="/exercise-test" element={<ExerciseTestPage />} />
              <Route path="/support/motion-speech" element={<MotionSpeechHarnessPage />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}
