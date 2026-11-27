import { lazy, Suspense, useEffect } from 'react';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  useNavigate,
} from '@tanstack/react-router';
import { AppShell } from '@/features/shell/AppShell';
import { HomePage } from '@/features/dashboard/HomePage';
import { AllAssessmentsPage } from '@/features/assessments/AllAssessmentsPage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { ReviewQueuePage } from '@/features/errors/ReviewQueuePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TaskTrackerPage } from '@/features/tasks/TaskTrackerPage';
import { useSubjects } from '@/lib/queries';

const SubjectPage = lazy(() =>
  import('@/features/subjects/SubjectPage').then((m) => ({ default: m.SubjectPage })),
);
const AssessmentPage = lazy(() =>
  import('@/features/assessments/AssessmentPage').then((m) => ({ default: m.AssessmentPage })),
);
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);

function RouteLoading() {
  return <div className="notion-page text-[var(--text-secondary)]">Loading…</div>;
}

function HomeOrOnboard() {
  const { data: subjects, isLoading } = useSubjects(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && subjects && subjects.length === 0) {
      if (!sessionStorage.getItem('tracker_onboarding_shown')) {
        sessionStorage.setItem('tracker_onboarding_shown', '1');
        navigate({ to: '/onboarding' });
      }
    }
  }, [isLoading, subjects, navigate]);

  return <HomePage />;
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomeOrOnboard,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/onboarding',
  component: OnboardingPage,
});

const assessmentsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/assessments',
  component: AllAssessmentsPage,
});

const assessmentDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/assessments/$id',
  validateSearch: (search: Record<string, unknown>): { focus?: string } => {
    const out: { focus?: string } = {};
    if (typeof search.focus === 'string') out.focus = search.focus;
    return out;
  },
  component: () => (
    <Suspense fallback={<RouteLoading />}>
      <AssessmentPage />
    </Suspense>
  ),
});

const subjectDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/subjects/$id',
  component: () => (
    <Suspense fallback={<RouteLoading />}>
      <SubjectPage />
    </Suspense>
  ),
});

const calendarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/calendar',
  component: () => (
    <Suspense fallback={<RouteLoading />}>
      <CalendarPage />
    </Suspense>
  ),
});

const reviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/review',
  component: ReviewQueuePage,
});

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tasks',
  component: TaskTrackerPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  validateSearch: (search: Record<string, unknown>): { tab?: string; add?: string } => {
    const out: { tab?: string; add?: string } = {};
    if (typeof search.tab === 'string') out.tab = search.tab;
    if (typeof search.add === 'string') out.add = search.add;
    return out;
  },
  component: SettingsPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  onboardingRoute,
  tasksRoute,
  assessmentsRoute,
  assessmentDetailRoute,
  subjectDetailRoute,
  calendarRoute,
  reviewRoute,
  settingsRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
