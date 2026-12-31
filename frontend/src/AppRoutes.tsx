import { lazy, Suspense, useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import PageLoader from './components/PageLoader';
import { isLocalDev } from './lib/env';
import { fetchJson } from './lib/staticData/core';

import Home from './pages/Home';
const Competitions = lazy(() => import('./pages/Competitions'));
const Competitions2027 = lazy(() => import('./pages/Competitions/Competitions2027'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const Shows = lazy(() => import('./pages/Shows'));
const ShowDogProfile = lazy(() => import('./pages/Shows/ShowDogProfile'));
const UnifiedDogProfile = lazy(() => import('./pages/UnifiedDogProfile'));
const SpeedRecords = lazy(() => import('./pages/SpeedRecords/index'));
const DoninoChampionship = lazy(() => import('./pages/DoninoChampionship/index'));
const DoninoAnalytics = lazy(() => import('./pages/DoninoAnalytics/index'));
const DoninoDogProfile = lazy(() => import('./pages/DoninoDogProfile'));
const Guide = lazy(() => import('./pages/Guide'));
const About = lazy(() => import('./pages/About'));
const Privacy = lazy(() => import('./pages/Privacy'));
const ShowJudgeRoute = lazy(() => import('./pages/Judges/JudgeRoutes').then((m) => ({ default: m.ShowJudgeRoute })));
const SportJudgeRoute = lazy(() => import('./pages/Judges/JudgeRoutes').then((m) => ({ default: m.SportJudgeRoute })));
const ShowExhibitionDetail = lazy(() => import('./pages/Shows/ShowExhibitionDetail'));
const EventResults = lazy(() => import('./pages/Events/EventResults'));
const ProtocolBuilder = lazy(() => import('./pages/ProtocolBuilder'));
const BreedsDirectory = lazy(() => import('./pages/Breeds'));
const BreedHub = lazy(() => import('./pages/BreedHub'));
const TrackerPage = lazy(() => import('./pages/Tracker/TrackerPage'));
const TrackerPrivacy = lazy(() => import('./pages/Tracker/TrackerPrivacy'));
const NotFound = lazy(() => import('./pages/NotFound'));

function LegacyProcoursingRedirect() {
  return <Navigate to="/competitions/ranking/2026/" replace />;
}

function CalendarRootRoute() {
  return <Navigate to={`/calendar/${new Date().getFullYear()}/`} replace />;
}

function LegacyTopRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const year = params.get('year') || '2026';
  params.delete('year');
  params.delete('tab');
  const qs = params.toString();
  const queryPart = qs ? `?${qs}` : '';
  return <Navigate to={`/competitions/ranking/${year}/${queryPart}`} replace />;
}

function LegacyJudgesListRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const year = params.get('year') || '2026';
  params.delete('year');
  params.delete('tab');
  const qs = params.toString();
  const queryPart = qs ? `?${qs}` : '';
  return <Navigate to={`/competitions/judges/${year}/${queryPart}`} replace />;
}

function CompetitionsBaseRoute() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryYear = searchParams.get('year') || '2026';
  const queryTab = searchParams.get('tab') || 'ranking';
  searchParams.delete('year');
  searchParams.delete('tab');
  const qs = searchParams.toString();
  const queryPart = qs ? `?${qs}` : '';
  const resolvedTab = queryTab === 'archive' || queryTab === 'judges' ? queryTab : 'ranking';
  return <Navigate to={`/competitions/${resolvedTab}/${queryYear}/${queryPart}${location.hash}`} replace />;
}

function ShowsBaseRoute() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryYear = searchParams.get('year') || '2026';
  const queryTab = searchParams.get('tab') || 'ranking';
  searchParams.delete('year');
  searchParams.delete('tab');
  const qs = searchParams.toString();
  const queryPart = qs ? `?${qs}` : '';
  const resolvedTab = queryTab === 'archive' || queryTab === 'judges' ? queryTab : 'ranking';
  return <Navigate to={`/shows/${resolvedTab}/${queryYear}/${queryPart}${location.hash}`} replace />;
}

function SpeedRecordsBaseRoute() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryYear = searchParams.get('year') || searchParams.get('years') || '2026';
  searchParams.delete('year');
  searchParams.delete('years');
  const qs = searchParams.toString();
  const queryPart = qs ? `?${qs}` : '';
  return <Navigate to={`/speed-records/${queryYear}/${queryPart}${location.hash}`} replace />;
}



function LegacyCompetitionRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/event/${id}/`} replace />;
}

function CompetitionsParamRoute() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryYear = searchParams.get('year');
  searchParams.delete('year');
  const qs = searchParams.toString();
  const queryPart = qs ? `?${qs}` : '';
  const resolvedYear = queryYear && queryYear !== '' ? queryYear : '2026';

  if (!id) return <Navigate to={`/competitions/ranking/${resolvedYear}/${queryPart}`} replace />;

  if (id === 'archive' || id === 'ranking' || id === 'judges') {
    return <Navigate to={`/competitions/${id}/${resolvedYear}/${queryPart}`} replace />;
  }
  if (id === 'calendar') {
    return <Navigate to={`/competitions/archive/${resolvedYear}/${queryPart}`} replace />;
  }
  if (id === '2027') {
    return <Navigate to={`/competitions/archive/2027/${queryPart}`} replace />;
  }
  if (/^20\d\d$/.test(id)) {
    return <Navigate to={`/competitions/archive/${id}/${queryPart}`} replace />;
  }
  return <LegacyCompetitionRedirect />;
}

function CompetitionsYearRoute() {
  const { tab, year } = useParams<{ tab: string; year: string }>();
  const location = useLocation();
  if (tab === 'calendar') {
    return <Navigate to={`/competitions/archive/${year || '2026'}/${location.search}`} replace />;
  }
  if (tab === 'archive' && year === '2027') {
    return <Competitions2027 />;
  }
  if (year !== 'all' && !/^20\d\d$/.test(year || '')) {
    return <NotFound />;
  }
  if (tab === 'archive' || tab === 'ranking' || tab === 'judges') {
    return <Competitions defaultTab={tab} />;
  }
  return <NotFound />;
}

function ShowsParamRoute() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryYear = searchParams.get('year');
  searchParams.delete('year');
  const qs = searchParams.toString();
  const queryPart = qs ? `?${qs}` : '';
  const resolvedYear = queryYear && queryYear !== '' ? queryYear : '2026';

  if (!id) return <Navigate to={`/shows/ranking/${resolvedYear}/${queryPart}`} replace />;

  if (id === 'archive' || id === 'ranking' || id === 'judges') {
    return <Navigate to={`/shows/${id}/${resolvedYear}/${queryPart}`} replace />;
  }
  if (id === 'calendar') {
    return <Navigate to={`/shows/archive/${resolvedYear}/${queryPart}`} replace />;
  }
  if (/^20\d\d$/.test(id)) {
    return <Navigate to={`/shows/archive/${id}/${queryPart}`} replace />;
  }
  return <NotFound />;
}

function ShowsYearRoute() {
  const { tab, year } = useParams<{ tab: string; year: string }>();
  const location = useLocation();
  if (tab === 'calendar') {
    return <Navigate to={`/shows/archive/${year || '2026'}/${location.search}`} replace />;
  }
  if (year !== 'all' && !/^20\d\d$/.test(year || '')) {
    return <NotFound />;
  }
  if (tab === 'archive' || tab === 'ranking' || tab === 'judges') {
    return <Shows defaultTab={tab} />;
  }
  return <NotFound />;
}

function LegacyExhibitionRedirect() {
  const { id } = useParams<{ id: string }>();
  if (!isLocalDev) return <Navigate to="/shows/" replace />;
  return <Navigate to={`/shows/exhibition/${id}/`} replace />;
}

function ShowDogIdRedirect() {
  const { id } = useParams<{ id: string }>();
  const [redirectId, setRedirectId] = useState<string | null>(null);
  
  useEffect(() => {
    setRedirectId(null);
    if (!id) return;
    
    let cancelled = false;
    
    // Load migrations via cached fetchJson and check if this ID needs redirect
    fetchJson<Array<{ old_id: string; new_id: string }>>('shows/id-migrations.json')
      .then((migrations) => {
        if (cancelled || !Array.isArray(migrations)) return;
        const migration = migrations.find(m => m.old_id === id);
        if (migration) {
          setRedirectId(migration.new_id);
        }
      })
      .catch(() => {
        // File might not exist or error loading - no redirect needed
      });
      
    return () => {
      cancelled = true;
    };
  }, [id]);
  
  if (redirectId && redirectId !== id) {
    return <Navigate to={`/dog/${redirectId}/`} replace />;
  }
  
  // Key by route id so switching dogs via search resets profile state cleanly
  return <UnifiedDogProfile key={id || 'dog'} />;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/preview/home" element={<Navigate to="/" replace />} />
        <Route path="/spa-shell" element={<Navigate to="/" replace />} />
        <Route path="/spa-shell/*" element={<Navigate to="/" replace />} />
        <Route path="/competitions" element={<CompetitionsBaseRoute />} />
        <Route path="/competitions/archive/2027" element={<Competitions2027 />} />
        <Route path="/competitions/archive/2027/" element={<Competitions2027 />} />
        <Route path="/competitions/2027" element={<Navigate to="/competitions/archive/2027/" replace />} />
        <Route path="/competitions/2027/" element={<Navigate to="/competitions/archive/2027/" replace />} />
        <Route path="/calendar" element={<CalendarRootRoute />} />
        <Route path="/calendar/" element={<CalendarRootRoute />} />
        <Route path="/calendar/:year" element={<CalendarPage />} />
        <Route path="/calendar/:year/" element={<CalendarPage />} />
        <Route path="/competitions/:id" element={<CompetitionsParamRoute />} />
        <Route path="/competitions/:tab/:year" element={<CompetitionsYearRoute />} />
        <Route path="/protocol-builder" element={<ProtocolBuilder />} />
        <Route path="/protocol-builder/*" element={<ProtocolBuilder />} />
        <Route path="/procoursing" element={<LegacyProcoursingRedirect />} />
        <Route path="/shows" element={<ShowsBaseRoute />} />
        <Route path="/shows/judges/:judgeId" element={<ShowJudgeRoute />} />
        <Route path="/shows/exhibition/:id" element={<ShowExhibitionDetail />} />
        <Route path="/shows/champions" element={<Navigate to="/shows/ranking/2026/" replace />} />
        <Route path="/shows/:id" element={<ShowsParamRoute />} />
        <Route path="/shows/:tab/:year" element={<ShowsYearRoute />} />
        <Route path="/shows/dog/:showDogId" element={<ShowDogProfile />} />
        <Route path="/shows/dog/:dogId/:breed" element={<ShowDogProfile />} />
        <Route path="/exhibition/:id" element={<LegacyExhibitionRedirect />} />
        <Route path="/top" element={<LegacyTopRedirect />} />
        <Route path="/top-dogs" element={<LegacyTopRedirect />} />
        <Route path="/dog/:id" element={<ShowDogIdRedirect />} />
        <Route path="/event/:id" element={<EventResults />} />
        <Route path="/speed-records" element={<SpeedRecordsBaseRoute />} />
        <Route path="/speed-records/:year" element={<SpeedRecords />} />
        <Route path="/coursing-records" element={<Navigate to="/speed-records/2026/" replace />} />
        <Route path="/donino/records" element={<Navigate to="/speed-records/2026/" replace />} />
        <Route path="/donino/records/:year" element={<SpeedRecords />} />
        <Route path="/donino/championship" element={<DoninoChampionship />} />
        <Route path="/donino/championship/standings" element={<Navigate to="/donino/championship/" replace />} />
        <Route path="/donino/championship/analytics" element={<Navigate to="/donino/analytics/" replace />} />
        <Route path="/donino-championship" element={<Navigate to="/donino/championship/" replace />} />
        <Route path="/donino/analytics" element={<DoninoAnalytics />} />
        <Route path="/breeds" element={<BreedsDirectory />} />
        <Route path="/breeds/" element={<BreedsDirectory />} />
        <Route path="/breed" element={<Navigate to="/breeds/" replace />} />
        <Route path="/breed/" element={<Navigate to="/breeds/" replace />} />
        <Route path="/breeds/:slug" element={<BreedHub />} />
        <Route path="/breed/:slug" element={<BreedHub />} />
        <Route path="/rating/:slug" element={<BreedHub />} />
        <Route path="/ratings/:slug" element={<BreedHub />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/privacy/" element={<Privacy />} />
        <Route path="/tracker" element={<TrackerPage />} />
        <Route path="/tracker/privacy" element={<TrackerPrivacy />} />
        <Route path="/tracker/privacy/" element={<TrackerPrivacy />} />
        <Route path="/donino-dog/:name/:breed" element={<DoninoDogProfile />} />
        <Route path="/judges" element={<LegacyJudgesListRedirect />} />
        <Route path="/judges/:judgeId" element={<SportJudgeRoute />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
