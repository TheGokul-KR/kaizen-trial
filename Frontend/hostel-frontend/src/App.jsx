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
import { ToastContainer } from "react-toastify";

// Lazy-load pages so they are downloaded when needed
const Settings = lazy(dashboardPageLoaders["/settings"]);
const Login = lazy(() => import("./pages/Login"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const WelcomePage = lazy(() => import("./pages/WelcomePage"));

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
const ManagementAdminManagement = lazy(() => import("./pages/ManagementAdminManagement"));

const TechnicianDashboard = lazy(() => import("./pages/TechnicianDashboard"));
const TechnicianComplaintView = lazy(dashboardPageLoaders["/technician/complaint/:id"]);
const TechnicianRadar = lazy(dashboardPageLoaders["/technician/radar"]);
const TechnicianActivateAccount = lazy(() => import("./pages/TechnicianActivateAccount"));
const HODActivateAccount = lazy(() => import("./pages/HODActivateAccount"));

const AdminCommunications = lazy(() => import("./pages/AdminCommunications"));

const HODDashboard = lazy(() => import("./pages/HODDashboard"));
const HODCreateTicket = lazy(dashboardPageLoaders["/hod/tickets/new"]);
const HODTicketDetail = lazy(dashboardPageLoaders["/hod/tickets/:id"]);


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
    <Suspense key={pathname} fallback={
      <div role="status" className={`grid min-h-dvh place-items-center text-sm font-semibold ${background}`}>
        <span className="inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 shadow-sm">
          <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />
          Opening page…
        </span>
      </div>
    }>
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
/* =========================================================
   APP
========================================================= */

function App() {
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    sessionStorage.removeItem("token");
    localStorage.removeItem("token");
    api.get("/auth/session", { signal: request.signal, timeout: 8000 })
      .then(({ data }) => {
        if (!request.signal.aborted) {
          storeSessionProfile(data.user);
          void syncAndroidPush(String(data.user.id)).catch(() => {});
        }
      })
      .catch(() => {
        if (!request.signal.aborted) clearSession();
      })
      .finally(() => {
        if (!request.signal.aborted) setCheckingSession(false);
      });
    return () => request.abort();
  }, []);

  const loading = <BrandLoader />;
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
        {checkingSession ? loading : <Routes>
        <Route path="/management" element={<ProtectedRoute allowedRoles={["managementadmin"]}><DashboardEntry><ManagementDashboard /></DashboardEntry></ProtectedRoute>} />
        <Route
          path="/"
          element={
            <RedirectIfLoggedIn>
              <WelcomePage />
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

        {/* =====================================================
            MANAGEMENT REPRESENTATIVE MANAGEMENT
        ===================================================== */}

        <Route
          path="/admin/management"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <ManagementAdminManagement />
            </ProtectedRoute>
          }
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
      <TechnicianRadar />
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
