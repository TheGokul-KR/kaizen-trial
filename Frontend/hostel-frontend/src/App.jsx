import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";

import "./pwa";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";

import BrandLoader from "./components/BrandLoader";
import DashboardEntry from "./components/DashboardEntry";
import api from "./services/api";
import { clearSession, storeSessionProfile } from "./utils/clearSession";
import { syncAndroidPush } from "./services/androidPush";
import { dashboardPageLoaders } from "./services/dashboardPageLoaders";
import { androidWelcomeComplete, completeAndroidWelcome, isAndroidApp } from "./utils/androidApp";
import WelcomePage from "./pages/WelcomePage";
import { ToastContainer } from "react-toastify";

// Lazy-load pages so they are downloaded when needed
const Settings = lazy(dashboardPageLoaders["/settings"]);
const Login = lazy(dashboardPageLoaders["/login"]);
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminActivateAccount = lazy(() => import("./pages/AdminActivateAccount"));
const AdminAdministratorRegistry = lazy(dashboardPageLoaders["/admin/administrators"]);
const AdminAdministratorForm = lazy(() => import("./pages/AdminAdministratorForm"));
const AdminAdministratorAccess = lazy(() => import("./pages/AdminAdministratorAccess"));
const AdminComplaints = lazy(dashboardPageLoaders["/admin/complaints"]);
const AdminComplaintDetail = lazy(dashboardPageLoaders["/admin/complaints/:id"]);
const AdminManageTechnicians = lazy(dashboardPageLoaders["/admin/technicians"]);
const AdminHODs = lazy(dashboardPageLoaders["/admin/hods"]);
const ManagementDashboard = lazy(() => import("./pages/ManagementDashboard"));

const TechnicianDashboard = lazy(() => import("./pages/TechnicianDashboard"));
const TechnicianComplaintView = lazy(dashboardPageLoaders["/technician/complaint/:id"]);
const TechnicianActivateAccount = lazy(() => import("./pages/TechnicianActivateAccount"));
const HODActivateAccount = lazy(() => import("./pages/HODActivateAccount"));

const AdminCommunications = lazy(() => import("./pages/AdminCommunications"));

const HODDashboard = lazy(() => import("./pages/HODDashboard"));
const HODCreateTicket = lazy(dashboardPageLoaders["/hod/tickets/new"]);
const HODTicketDetail = lazy(dashboardPageLoaders["/hod/tickets/:id"]);
const dashboardPaths = new Set(["/admin", "/hod", "/technician", "/management"]);


/* =========================================================
   PROTECTED ROUTE
========================================================= */

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { pathname } = useLocation();
  const role = sessionStorage.getItem("role")?.trim().toLowerCase();
  if (!role || (allowedRoles.length && !allowedRoles.includes(role))) {
    return <Navigate to="/login" replace />;
  }

  const background = {
    admin: "bg-[#e6f7f5] text-teal-900",
    hod: "bg-[#f3f1f9] text-violet-900",
    technician: "bg-[#eaf4f6] text-teal-900",
    managementadmin: "bg-slate-50 text-slate-800",
  }[role];

  return (
    <Suspense key={pathname} fallback={isAndroidApp && dashboardPaths.has(pathname) ? <BrandLoader still /> : (
      <div role="status" className={`grid min-h-dvh place-items-center text-sm font-semibold ${background}`}>
        <span className="inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 shadow-sm">
          <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />
          Opening page…
        </span>
      </div>
    )}>
      {children}
    </Suspense>
  );
};
const getHomeForSession = () => {
  const role = (sessionStorage.getItem("role") || "").trim().toLowerCase();
  if (role === "hod") return "/hod";
  if (role === "admin") return "/admin";
  if (role === "managementadmin") return "/management";
  if (role === "technician") return "/technician";
  return null;
};

const RedirectIfLoggedIn = ({ children }) => {
  const home = getHomeForSession();
  return home ? <Navigate to={home} replace /> : children;
};

function PublicHome() {
  return androidWelcomeComplete() ? <Navigate to="/login" replace /> : <WelcomePage />;
}
/* =========================================================
   APP
========================================================= */

function App() {
  const [sessionState, setSessionState] = useState("checking");
  const [sessionAttempt, setSessionAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    let retryTimer;
    sessionStorage.removeItem("token");
    localStorage.removeItem("token");

    async function checkSession(retrying = false) {
      try {
        const { data } = await api.get("/auth/session", {
          signal: request.signal,
          timeout: retrying ? 40_000 : 20_000,
        });
        if (request.signal.aborted) return;
        if (!data?.user?.id || !data.user.role) throw new Error("Incomplete sign-in response");
        storeSessionProfile(data.user);
        completeAndroidWelcome();
        void syncAndroidPush(String(data.user.id)).catch(() => {});
        setSessionState("ready");
      } catch (error) {
        if (request.signal.aborted) return;
        if (error.response?.status === 401) {
          clearSession();
          setSessionState("ready");
        } else if (retrying) {
          setSessionState("unavailable");
        } else {
          setSessionState("retrying");
          retryTimer = window.setTimeout(() => void checkSession(true), 1_500);
        }
      }
    }

    void checkSession();
    return () => {
      request.abort();
      window.clearTimeout(retryTimer);
    };
  }, [sessionAttempt]);

  function retrySession() {
    setSessionState("checking");
    setSessionAttempt(attempt => attempt + 1);
  }

  const loading = <BrandLoader still={isAndroidApp} />;
  const sessionLoading = <BrandLoader still={isAndroidApp} label={sessionState === "retrying" ? "Still connecting to KAIZEN…" : "Checking sign-in…"} showLabel={sessionState === "retrying"} />;
  const sessionUnavailable = (
    <main className="kaizen-loading px-5 text-center">
      <h1 className="text-xl font-bold">Couldn’t check your sign-in</h1>
      <p role="status" className="max-w-xs text-sm">Check your connection and try again to reopen KAIZEN.</p>
      <button
        type="button"
        onClick={retrySession}
        className="min-h-11 rounded-xl bg-emerald-800 px-6 py-2 text-sm font-bold text-white hover:bg-emerald-900"
      >
        Try again
      </button>
    </main>
  );
  return (
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        newestOnTop
        closeOnClick
        pauseOnHover
      />


        {/* =====================================================
            PUBLIC
        ===================================================== */}
      <Suspense fallback={loading}>
        {sessionState === "unavailable" ? sessionUnavailable : sessionState !== "ready" ? sessionLoading : <Routes>
        <Route path="/management" element={<ProtectedRoute allowedRoles={["managementadmin"]}><DashboardEntry><ManagementDashboard /></DashboardEntry></ProtectedRoute>} />
        <Route
          path="/"
          element={
            <RedirectIfLoggedIn>
              <PublicHome />
            </RedirectIfLoggedIn>
          }
        />

        <Route
          path="/login"
          element={
            <RedirectIfLoggedIn>
              <Login />
            </RedirectIfLoggedIn>
          }
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />
{/* ACCOUNT ACTIVATION ROUTES — PUBLIC */}

<Route
  path="/technician/activate"
  element={<TechnicianActivateAccount />}
/>

<Route
  path="/hod/activate"
  element={<HODActivateAccount />}
/>

<Route
  path="/hod/activate-account"
  element={<HODActivateAccount />}
/>



<Route
  path="/admin/activate"
  element={<AdminActivateAccount />}
/>
        {/* =====================================================
            ADMIN
        ===================================================== */}

<Route
  path="/admin"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardEntry><AdminDashboard /></DashboardEntry>
    </ProtectedRoute>
  }
/>

      <Route
  path="/admin/administrators"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAdministratorRegistry />
    </ProtectedRoute>
  }
/>
      <Route
  path="/admin/administrators/new"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAdministratorForm />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin/administrators/access"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAdministratorAccess />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin/administrators/:id"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAdministratorForm />
    </ProtectedRoute>
  }
/>
        {/* ADMIN TICKETS */}

        <Route
          path="/admin/complaints"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminComplaints />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/complaints/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminComplaintDetail />
            </ProtectedRoute>
          }
        />
<Route
  path="/admin/hods"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminHODs />
    </ProtectedRoute>
  }
/>

<Route
  path="/hod/settings"
  element={
    <ProtectedRoute allowedRoles={["hod"]}>
      <Settings role="hod" />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin/settings"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <Settings role="admin" />
    </ProtectedRoute>
  }
/>

<Route
  path="/technician/settings"
  element={
    <ProtectedRoute allowedRoles={["technician"]}>
      <Settings role="technician" />
    </ProtectedRoute>
  }
/>
        {/* =====================================================
            ADMIN TECHNICIAN MANAGEMENT
        ===================================================== */}

        <Route
          path="/admin/technicians"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminManageTechnicians />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/management"
          element={<Navigate to="/admin/administrators" replace />}
        />

        {/* =====================================================
            ADMIN COMMUNICATIONS
        ===================================================== */}

        <Route
          path="/admin/communications"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminCommunications />
            </ProtectedRoute>
          }
        />

        {/* =====================================================
            MANAGEMENT ADMIN
        ===================================================== */}


        {/* =====================================================
            HOD
        ===================================================== */}

        <Route
          path="/hod"
          element={
            <ProtectedRoute allowedRoles={["hod"]}>
              <DashboardEntry><HODDashboard /></DashboardEntry>
            </ProtectedRoute>
          }
        />

        <Route
          path="/hod/tickets/new"
          element={
            <ProtectedRoute allowedRoles={["hod"]}>
              <HODCreateTicket />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hod/tickets/:id/edit"
          element={
            <ProtectedRoute allowedRoles={["hod"]}>
              <HODCreateTicket />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hod/tickets/:id"
          element={
            <ProtectedRoute allowedRoles={["hod"]}>
              <HODTicketDetail />
            </ProtectedRoute>
          }
        />

{/* =====================================================
    TECHNICIAN
===================================================== */}

<Route
  path="/technician"
  element={
    <ProtectedRoute allowedRoles={["technician"]}>
      <DashboardEntry><TechnicianDashboard /></DashboardEntry>
    </ProtectedRoute>
  }
/>
<Route
  path="/technician/complaint/:id"
  element={
    <ProtectedRoute allowedRoles={["technician"]}>
      <TechnicianComplaintView />
    </ProtectedRoute>
  }
/>
<Route
  path="/technician/radar"
  element={
    <ProtectedRoute allowedRoles={["technician"]}>
      <Navigate to="/technician" replace />
    </ProtectedRoute>
  }
/>
        {/* =====================================================
            OLD V1 ROUTES
        ===================================================== */}

        <Route
          path="/student/*"
          element={
            <Navigate to="/login" replace />
          }
        />

        <Route
          path="/signup"
          element={
            <Navigate to="/login" replace />
          }
        />

        <Route
          path="/request-access"
          element={
            <Navigate to="/login" replace />
          }
        />

        {/* =====================================================
            UNKNOWN ROUTES
        ===================================================== */}

        <Route
          path="*"
          element={
            <Navigate to="/" replace />
          }
        />

        </Routes>}
      </Suspense>
    </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
