import { lazy, Suspense } from "react";import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import "./pwa";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";

import StartupSplash from "./components/StartupSplash";
import { clearSession } from "./utils/clearSession";
import { ToastContainer } from "react-toastify";

// Lazy-load pages so they are downloaded when needed
const Settings = lazy(() => import("./pages/Settings"));
const Login = lazy(() => import("./pages/Login"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const WelcomePage = lazy(() => import("./pages/WelcomePage"));

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminActivateAccount = lazy(() => import("./pages/AdminActivateAccount"));
const AdminAdministratorRegistry = lazy(() => import("./pages/AdminAdministratorRegistry"));
const AdminAdministratorForm = lazy(() => import("./pages/AdminAdministratorForm"));
const AdminAdministratorAccess = lazy(() => import("./pages/AdminAdministratorAccess"));
const AdminComplaints = lazy(() => import("./pages/AdminComplaints"));
const AdminComplaintDetail = lazy(() => import("./pages/AdminComplaintDetail"));
const AdminManageTechnicians = lazy(() => import("./pages/AdminManageTechnicians"));
const AdminHODs = lazy(() => import("./pages/AdminHODs.jsx"));
const ManagementDashboard = lazy(() => import("./pages/ManagementDashboard"));
const ManagementAdminManagement = lazy(() => import("./pages/ManagementAdminManagement"));

const TechnicianDashboard = lazy(() => import("./pages/TechnicianDashboard"));
const TechnicianComplaintView = lazy(() => import("./pages/TechnicianComplaintView"));
const TechnicianRadar = lazy(() => import("./pages/TechnicianRadar"));
const TechnicianActivateAccount = lazy(() => import("./pages/TechnicianActivateAccount"));
const HODActivateAccount = lazy(() => import("./pages/HODActivateAccount"));

const AdminCommunications = lazy(() => import("./pages/AdminCommunications"));

const HODDashboard = lazy(() => import("./pages/HODDashboard"));
const HODCreateTicket = lazy(() => import("./pages/HODCreateTicket"));
const HODTicketDetail = lazy(() => import("./pages/HODTicketDetail"));


/* =========================================================
   PROTECTED ROUTE
========================================================= */

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const token = sessionStorage.getItem("token");
  const role = sessionStorage.getItem("role")?.trim().toLowerCase();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));

    if (payload.exp && payload.exp * 1000 < Date.now()) {
clearSession();

      return <Navigate to="/login" replace />;
    }
  } catch {
clearSession();

    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles.length > 0 &&
    !allowedRoles
      .map((item) => item.toLowerCase())
      .includes(role)
  ) {
    return <Navigate to="/login" replace />;
  }

  return children;
};
const getHomeForSession = () => {
  const token = sessionStorage.getItem("token");
  if (!token) return null;

  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
  } catch {
    return null;
  }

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
  return (
    <BrowserRouter>
      <StartupSplash />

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
<Suspense

  fallback={
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#04222a",
        color: "#ffffff",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      Loading...
    </div>
  }
>
  <Routes>
        <Route path="/management" element={<ProtectedRoute allowedRoles={["managementadmin"]}><ManagementDashboard /></ProtectedRoute>} />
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
      <AdminDashboard />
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
              <HODDashboard />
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
      <TechnicianDashboard />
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

      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;