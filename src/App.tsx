import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Footer } from './components/Footer';
import { InfoModal, PolicyTopic } from './components/InfoModal';
import { Navbar } from './components/Navbar';
import { AboutPage } from './pages/AboutPage';
import { AdminAuthPage } from './pages/AdminAuthPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BookTicketPage } from './pages/BookTicketPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PortalTab, PortalsPage } from './pages/PortalsPage';
import { ServicesPage } from './pages/ServicesPage';
import { StaffAuthPage } from './pages/StaffAuthPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { TrainDetailsPage } from './pages/TrainDetailsPage';
import { TrainsPage } from './pages/TrainsPage';
import { Language, PageId, PassengerUser, SearchQuery, UserRole } from './types';
import {
  apiFetch,
  clearStoredAuthToken,
  getDateWindow,
  setStoredAuthToken,
} from './utils/bookingUtils';

const PAGE_ROUTE_MAP: Record<PageId, string> = {
  home: '/',
  'book-ticket': '/book-ticket',
  trains: '/trains',
  services: '/services',
  about: '/about',
  login: '/login',
  portal: '/dashboard/passenger',
};

function getActivePageFromPath(pathname: string): PageId {
  if (pathname.startsWith('/trains')) return 'trains';
  if (pathname.startsWith('/book-ticket')) return 'book-ticket';
  if (pathname.startsWith('/services')) return 'services';
  if (pathname.startsWith('/about')) return 'about';
  if (pathname.startsWith('/login')) return 'login';
  if (pathname.startsWith('/dashboard')) return 'portal';
  return 'home';
}

interface RoleGuardProps {
  user: PassengerUser | null;
  authLoading: boolean;
  allowedRoles: UserRole[];
  redirectTo?: string;
  language: Language;
  children: React.ReactNode;
}

function RoleGuard({
  user,
  authLoading,
  allowedRoles,
  redirectTo = '/login',
  language,
  children,
}: RoleGuardProps) {
  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F7F5EE]">
        <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-white border border-[#0B3B24]/12 shadow-sm text-sm font-semibold text-[#062A18]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8462E]" />
          <span>{language === 'bn' ? 'সেশন যাচাই হচ্ছে...' : 'Restoring railway session...'}</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={redirectTo} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'staff'
        ? '/staff/dashboard'
        : '/dashboard/passenger';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const { minDate } = useMemo(() => getDateWindow(7), []);
  const location = useLocation();
  const navigate = useNavigate();

  const [language, setLanguage] = useState<Language>('en');
  const [policyTopic, setPolicyTopic] = useState<PolicyTopic>(null);
  const [currentUser, setCurrentUser] = useState<PassengerUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [postLoginTarget, setPostLoginTarget] = useState<string>('/book-ticket');

  const [searchQuery, setSearchQuery] = useState<SearchQuery>({
    from: '',
    to: '',
    date: minDate,
    seatClass: 'All Classes',
  });

  const [preselectedTrainId, setPreselectedTrainId] = useState<string | null>(null);

  const activePage = getActivePageFromPath(location.pathname);
  const isOpsRoute =
    location.pathname.startsWith('/staff') || location.pathname.startsWith('/admin');

  // Restore verified HttpOnly cookie / first-party Google OAuth handoff session on browser reload
  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const hashMatch = window.location.hash.match(/oauth_token=([^&]+)/);
        if (hashMatch) {
          const handoffToken = decodeURIComponent(hashMatch[1]);
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          try {
            const ex = await apiFetch<{ user: PassengerUser }>('/api/auth/oauth/exchange', {
              method: 'POST',
              body: JSON.stringify({ token: handoffToken }),
            });
            if (active && ex.user) {
              setStoredAuthToken(ex.user.token);
              setCurrentUser(ex.user);
              if (window.location.pathname.startsWith('/login')) {
                navigate('/book-ticket', { replace: true });
              }
              return;
            }
          } catch (oauthErr) {
            console.error('OAuth handoff exchange failed:', oauthErr);
            if (active) {
              navigate('/login?oauth_error=oauth_exchange_failed', { replace: true });
              return;
            }
          }
        }

        const res = await apiFetch<{ user: PassengerUser | null }>('/api/auth/session');
        if (active && res.user) {
          setStoredAuthToken(res.user.token);
          setCurrentUser(res.user);
          return;
        }
        // Fallback: check if same-origin Better Auth session cookie exists
        try {
          const syncRes = await apiFetch<{ user: PassengerUser }>('/api/auth/ba/sync-session', {
            method: 'POST',
          });
          if (active && syncRes.user) {
            setStoredAuthToken(syncRes.user.token);
            setCurrentUser(syncRes.user);
            return;
          }
        } catch {
          // No Better Auth social session present; normal unauthenticated state
        }
        if (active) clearStoredAuthToken();
      } catch (err) {
        console.error('Session restore failed:', err);
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    restoreSession();
    return () => {
      active = false;
    };
  }, [navigate]);

  const navigateTo = (page: PageId) => {
    if (page === 'portal') {
      if (!currentUser) {
        setPostLoginTarget('/dashboard/passenger');
        navigate('/login');
      } else if (currentUser.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (currentUser.role === 'staff') {
        navigate('/staff/dashboard');
      } else {
        navigate('/dashboard/passenger');
      }
    } else {
      navigate(PAGE_ROUTE_MAP[page] || '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackLive = () => {
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document
          .getElementById('live-tracker')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 110);
    } else {
      document
        .getElementById('live-tracker')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Every Search / Book Train entry point redirects directly to Login if unauthenticated
  const handleSearchTrains = () => {
    if (!currentUser && !authLoading) {
      setPostLoginTarget('/book-ticket');
      navigate('/login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate('/book-ticket');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookTrain = (trainId: string) => {
    setPreselectedTrainId(trainId);
    if (!currentUser && !authLoading) {
      setPostLoginTarget('/book-ticket');
      navigate('/login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate('/book-ticket');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthenticated = (user: PassengerUser) => {
    setStoredAuthToken(user.token);
    setCurrentUser(user);
    if (user.role === 'admin') {
      navigate('/admin/dashboard');
    } else if (user.role === 'staff') {
      navigate('/staff/dashboard');
    } else {
      navigate(postLoginTarget || '/book-ticket');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    }
    clearStoredAuthToken();
    setCurrentUser(null);
    if (location.pathname.startsWith('/staff')) {
      navigate('/staff/login');
    } else if (location.pathname.startsWith('/admin')) {
      navigate('/admin/login');
    } else if (
      location.pathname.startsWith('/login') ||
      location.pathname.startsWith('/dashboard') ||
      location.pathname.startsWith('/book-ticket')
    ) {
      navigate('/');
    }
  };

  const renderPassengerPortal = (forcedTab?: PortalTab) => (
    <PortalsPage
      language={language}
      currentUser={currentUser}
      onUpdateUser={setCurrentUser}
      onGoToLogin={() => navigate('/login')}
      forcedTab={forcedTab}
    />
  );

  const dashboardRedirectPath = !currentUser
    ? '/login'
    : currentUser.role === 'admin'
    ? '/admin/dashboard'
    : currentUser.role === 'staff'
    ? '/staff/dashboard'
    : '/dashboard/passenger';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5EE] text-[#0B3B24] overflow-x-clip">
      {!isOpsRoute && (
        <Navbar
          activePage={activePage}
          onNavigate={navigateTo}
          onTrackLive={handleTrackLive}
          user={currentUser}
          onLogout={handleLogout}
          language={language}
          onToggleLanguage={setLanguage}
        />
      )}

      <main className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                language={language}
                searchQuery={searchQuery}
                onChangeSearch={setSearchQuery}
                onExecuteSearch={handleSearchTrains}
                onNavigate={navigateTo}
                onBookTrain={handleBookTrain}
              />
            }
          />
          <Route
            path="/trains"
            element={<TrainsPage language={language} onBookTrain={handleBookTrain} />}
          />
          <Route
            path="/trains/:id"
            element={<TrainDetailsPage language={language} onBookTrain={handleBookTrain} />}
          />
          <Route
            path="/book-ticket"
            element={
              authLoading ? (
                <div className="min-h-[60vh] flex items-center justify-center bg-[#F7F5EE]">
                  <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-white border border-[#0B3B24]/12 shadow-sm text-sm font-semibold text-[#062A18]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C8462E]" />
                    <span>
                      {language === 'bn' ? 'সেশন যাচাই হচ্ছে...' : 'Restoring railway session...'}
                    </span>
                  </div>
                </div>
              ) : (
                <BookTicketPage
                  language={language}
                  currentUser={currentUser}
                  searchQuery={searchQuery}
                  onChangeSearch={setSearchQuery}
                  onRequireAuth={() => {
                    setPostLoginTarget('/book-ticket');
                    navigate('/login');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  preselectedTrainId={preselectedTrainId}
                  onClearPreselectedTrain={() => setPreselectedTrainId(null)}
                />
              )
            }
          />
          <Route
            path="/services"
            element={<ServicesPage language={language} onBookNow={handleSearchTrains} />}
          />
          <Route
            path="/about"
            element={
              <AboutPage language={language} onExploreTrains={() => navigateTo('trains')} />
            }
          />

          {/* Strictly Client / Passenger Login */}
          <Route
            path="/login"
            element={
              <LoginPage
                language={language}
                pendingSearch={searchQuery}
                onAuthenticated={handleAuthenticated}
                onCancel={() => navigateTo('home')}
              />
            }
          />

          {/* Passenger Dashboard & Public PNR Lookup */}
          <Route
            path="/dashboard"
            element={
              authLoading ? (
                <div className="min-h-[60vh] flex items-center justify-center bg-[#F7F5EE]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#062A18]" />
                </div>
              ) : (
                <Navigate to={dashboardRedirectPath} replace />
              )
            }
          />
          <Route
            path="/dashboard/passenger"
            element={
              <RoleGuard
                user={currentUser}
                authLoading={authLoading}
                allowedRoles={['passenger']}
                redirectTo="/login"
                language={language}
              >
                {renderPassengerPortal('passenger')}
              </RoleGuard>
            }
          />
          <Route path="/pnr" element={renderPassengerPortal('pnr')} />

          {/* Dedicated Staff Auth & Dashboard (Completely Isolated from Client & Admin) */}
          <Route
            path="/staff/login"
            element={
              currentUser?.role === 'staff' ? (
                <Navigate to="/staff/dashboard" replace />
              ) : (
                <StaffAuthPage
                  language={language}
                  initialMode="login"
                  onAuthenticated={handleAuthenticated}
                  onToggleLanguage={setLanguage}
                />
              )
            }
          />
          <Route
            path="/staff/register"
            element={
              currentUser?.role === 'staff' ? (
                <Navigate to="/staff/dashboard" replace />
              ) : (
                <StaffAuthPage
                  language={language}
                  initialMode="register"
                  onAuthenticated={handleAuthenticated}
                  onToggleLanguage={setLanguage}
                />
              )
            }
          />
          <Route
            path="/staff/dashboard"
            element={
              <RoleGuard
                user={currentUser}
                authLoading={authLoading}
                allowedRoles={['staff']}
                redirectTo="/staff/login"
                language={language}
              >
                {currentUser && (
                  <StaffDashboardPage
                    language={language}
                    currentUser={currentUser}
                    onLogout={handleLogout}
                    onToggleLanguage={setLanguage}
                  />
                )}
              </RoleGuard>
            }
          />

          {/* Dedicated Admin Auth & Dashboard (Completely Isolated from Client & Staff) */}
          <Route
            path="/admin/login"
            element={
              currentUser?.role === 'admin' ? (
                <Navigate to="/admin/dashboard" replace />
              ) : (
                <AdminAuthPage
                  language={language}
                  initialMode="login"
                  onAuthenticated={handleAuthenticated}
                  onToggleLanguage={setLanguage}
                />
              )
            }
          />
          <Route
            path="/admin/register"
            element={
              currentUser?.role === 'admin' ? (
                <Navigate to="/admin/dashboard" replace />
              ) : (
                <AdminAuthPage
                  language={language}
                  initialMode="register"
                  onAuthenticated={handleAuthenticated}
                  onToggleLanguage={setLanguage}
                />
              )
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RoleGuard
                user={currentUser}
                authLoading={authLoading}
                allowedRoles={['admin']}
                redirectTo="/admin/login"
                language={language}
              >
                {currentUser && (
                  <AdminDashboardPage
                    language={language}
                    currentUser={currentUser}
                    onLogout={handleLogout}
                    onToggleLanguage={setLanguage}
                  />
                )}
              </RoleGuard>
            }
          />

          {/* Legacy operational route redirects */}
          <Route path="/ops-portal" element={<Navigate to="/staff/login" replace />} />
          <Route path="/dashboard/staff" element={<Navigate to="/staff/dashboard" replace />} />
          <Route path="/dashboard/admin" element={<Navigate to="/admin/dashboard" replace />} />

          <Route path="*" element={<NotFoundPage language={language} />} />
        </Routes>
      </main>

      {!isOpsRoute && (
        <Footer
          language={language}
          onNavigate={navigateTo}
          onTrackLive={handleTrackLive}
          onOpenPolicyModal={(topic) => setPolicyTopic(topic)}
        />
      )}

      <InfoModal
        language={language}
        topic={policyTopic}
        onClose={() => setPolicyTopic(null)}
        onGoToContact={() => navigateTo('about')}
      />
    </div>
  );
}
