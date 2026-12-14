
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import { ToastProvider, useToast } from "./components/Toast";
import Login from "./pages/Login";
import { authService } from "./services/authService";
import { getPreferences } from "./services/preferences";
import "./styles.css";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const MetersPage = lazy(() => import("./pages/MetersPage"));
const MeterAnalysis = lazy(() => import("./pages/MeterAnalysis"));
const ConsumptionAnalytics = lazy(() => import("./pages/ConsumptionAnalytics"));
const AnomalyDetection = lazy(() => import("./pages/AnomalyDetection"));
const ForecastingPage = lazy(() => import("./pages/ForecastingPage"));
const InvestigationsPage = lazy(() => import("./pages/InvestigationsPage"));
const Reports = lazy(() => import("./pages/Reports"));
const DataQualityPage = lazy(() => import("./pages/DataQualityPage"));
const MeterHealth = lazy(() => import("./pages/MeterHealth"));
const Settings = lazy(() => import("./pages/Settings"));
const About = lazy(() => import("./pages/About"));
const UserManagement = lazy(() => import("./pages/UserManagement"));
const CustomerBilling = lazy(() => import("./pages/CustomerBilling"));

function AppShell() {
  const [currentUser, setCurrentUser] = useState(null);
  const [billingView, setBillingView] = useState(null);
  const [booting, setBooting] = useState(() => Boolean(authService.getToken()));
  const [page, setPage] = useState("dashboard");
  const [selectedMeterId, setSelectedMeterId] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [compactTables, setCompactTables] = useState(
    () => getPreferences().compactTables
  );

  const { addToast } = useToast();

  useEffect(() => {
    if (currentUser) window.scrollTo(0, 0);
  }, [page, selectedMeterId, currentUser]);

  useEffect(() => {
    function handlePreferences() {
      setCompactTables(getPreferences().compactTables);
    }

    window.addEventListener("meteriq:preferences", handlePreferences);

    return () =>
      window.removeEventListener("meteriq:preferences", handlePreferences);
  }, []);

  useEffect(() => {
    if (!authService.getToken()) return;
    const controller = new AbortController();
    let active = true;

    // Never put a cold API on the critical path to public examples.
    const deadline = window.setTimeout(() => {
      active = false;
      controller.abort();
      setBooting(false);
      addToast("Session check timed out. Sign in or reload to retry.", "warning");
    }, 2000);

    authService.validateSession(controller.signal).then(user => {
      if (active) setCurrentUser(user);
    }).catch(() => {
      if (active) addToast("Unable to verify your session. Please sign in.", "warning");
    }).finally(() => {
      window.clearTimeout(deadline);
      if (active) setBooting(false);
    });

    return () => {
      active = false;
      window.clearTimeout(deadline);
      controller.abort();
    };
  }, [addToast]);

  useEffect(() => {
    function handleUnauthorized() {
      setCurrentUser(null);
      setPage("dashboard");

      addToast(
        "Your session expired. Please sign in again.",
        "warning"
      );
    }

    window.addEventListener("meteriq:unauthorized", handleUnauthorized);

    return () =>
      window.removeEventListener(
        "meteriq:unauthorized",
        handleUnauthorized
      );
  }, [addToast]);

  const handleLogin = (user, destination) => {
    setBillingView(user.role === "customer" ? destination : null);
    setCurrentUser(user);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setPage("dashboard");

    addToast(
      `Signed in as ${user.fullName || user.email} (${user.role})`,
      "success"
    );
  };

  function endSession(switchAccount = false) {
    void authService.logout();
    setCurrentUser(null);
    const home = window.location.pathname + window.location.search;
    window.history.replaceState(null, "", switchAccount ? "#switch-account" : home);
    setPage("dashboard");
    setSelectedMeterId(null);
    setIsMobileMenuOpen(false);
    if (!switchAccount) addToast("Logged out successfully", "info");
  }

  const openMeter = useCallback(
    (meter) => {
      const id = meter?.meter_id || meter?.id;

      if (!id) {
        addToast(
          "This record does not have a meter identifier.",
          "error"
        );
        return;
      }

      setSelectedMeterId(id);
      setPage("meter-detail");
    },
    [addToast]
  );

  const openMeterById = useCallback((meterId) => {
    if (!meterId) return;

    setSelectedMeterId(meterId);
    setPage("meter-detail");
  }, []);

  const renderPage = () => {
    switch (page) {
      case "dashboard":
        return (
          <Dashboard
            onSelectMeter={openMeter}
            onNavigate={(targetPage) => setPage(targetPage)}
            currentUser={currentUser}
          />
        );

      case "meters":
        return <MetersPage onSelectMeter={openMeter} />;

      case "meter-detail":
        return (
          <MeterAnalysis
            meterId={selectedMeterId}
            currentUser={currentUser}
            onBack={() => setPage("meters")}
            onNavigateToInvestigations={() =>
              setPage("investigations")
            }
            onShowToast={addToast}
          />
        );

      case "consumption":
        return <ConsumptionAnalytics />;

      case "anomalies":
        return (
          <AnomalyDetection
            currentUser={currentUser}
            onSelectMeterById={openMeterById}
            onNavigateToInvestigations={() =>
              setPage("investigations")
            }
            onShowToast={addToast}
          />
        );

      case "forecasting":
        return <ForecastingPage />;

      case "investigations":
        return (
          <InvestigationsPage
            currentUser={currentUser}
            onSelectMeterById={openMeterById}
            onShowToast={addToast}
          />
        );

      case "reports":
        return <Reports onShowToast={addToast} />;

      case "data-quality":
        return <DataQualityPage />;

      case "meter-health":
        return <MeterHealth />;

      case "settings":
        return <Settings onShowToast={addToast} />;

      case "about":
        return <About />;

      case "user-management":
        if (currentUser?.role === "admin") {
          return <UserManagement onShowToast={addToast} />;
        }

        return (
          <Dashboard
            onSelectMeter={openMeter}
            onNavigate={(targetPage) => setPage(targetPage)}
            currentUser={currentUser}
          />
        );

      default:
        return (
          <Dashboard
            onSelectMeter={openMeter}
            onNavigate={(targetPage) => setPage(targetPage)}
            currentUser={currentUser}
          />
        );
    }
  };

  if (booting) {
    return (
      <div className="loading-screen full-screen">
        <div className="loading-spinner" />
        <p className="loading-text">
          Restoring your MeterIQ session…
        </p>
        <a className="preview-entry" href={`${import.meta.env.BASE_URL}billing-demo.html`}>View sample bills <span aria-hidden="true">→</span></a>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <main className="login-main">
        <Login onLogin={handleLogin} />
      </main>
    );
  }

  if (currentUser.role === "customer") {
    return (
      <CustomerBilling
        key={currentUser.id}
        user={currentUser}
        initialView={billingView}
        onLogout={() => endSession()}
        onSwitchAccount={() => endSession(true)}
      />
    );
  }

  return (
    <div className="app">
      <Sidebar
        page={page}
        setPage={setPage}
        onLogout={() => endSession()}
        onSwitchAccount={() => endSession(true)}
        role={currentUser.role}
        user={currentUser}
        isMobileOpen={isMobileMenuOpen}
        setIsMobileOpen={setIsMobileMenuOpen}
      />

      <main>
        <Header
          page={page}
          user={currentUser}
          role={currentUser.role}
          onOpenMeter={openMeterById}
          isMobileOpen={isMobileMenuOpen}
          onToggleMobileMenu={() =>
            setIsMobileMenuOpen((open) => !open)
          }
        />

        <div
          className={`page-content ${
            compactTables ? "compact-tables" : ""
          }`}
        >
          {renderPage()}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<div className="loading-screen full-screen" role="status">Loading workspace…</div>}>
        <AppShell />
      </Suspense>
    </ToastProvider>
  );
}
