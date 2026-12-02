export const dashboardPageLoaders = {
  "/login": () => import("../pages/Login"),
  "/admin/administrators": () => import("../pages/AdminAdministratorRegistry"),
  "/admin/complaints": () => import("../pages/AdminComplaints"),
  "/admin/complaints/:id": () => import("../pages/AdminComplaintDetail"),
  "/admin/hods": () => import("../pages/AdminHODs.jsx"),
  "/settings": () => import("../pages/Settings"),
  "/admin/technicians": () => import("../pages/AdminManageTechnicians"),
  "/hod/tickets/new": () => import("../pages/HODCreateTicket"),
  "/hod/tickets/:id": () => import("../pages/HODTicketDetail"),
  "/technician/complaint/:id": () => import("../pages/TechnicianComplaintView"),
  "/technician/radar": () => import("../pages/TechnicianRadar"),
};

export function preloadDashboardPage(path) {
  const connection = navigator.connection;
  if (connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType)) return;
  const route = path.replace(/^\/(?:admin|hod|technician)\/settings$/, "/settings")
    .replace(/^(\/(?:admin\/complaints|hod\/tickets|technician\/complaint))\/[a-f0-9]{24}$/i, "$1/:id");
  void dashboardPageLoaders[route]?.().catch(() => {});
}
