export const adminPageLoaders = {
  "/admin/administrators": () => import("../pages/AdminAdministratorRegistry"),
  "/admin/complaints": () => import("../pages/AdminComplaints"),
  "/admin/complaints/:id": () => import("../pages/AdminComplaintDetail"),
  "/admin/hods": () => import("../pages/AdminHODs.jsx"),
  "/admin/settings": () => import("../pages/Settings"),
  "/admin/technicians": () => import("../pages/AdminManageTechnicians"),
};

export function preloadAdminPage(path) {
  const connection = navigator.connection;
  if (connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType)) return;
  const route = /^\/admin\/complaints\/[^/]+$/.test(path) ? "/admin/complaints/:id" : path;
  void adminPageLoaders[route]?.().catch(() => {});
}
