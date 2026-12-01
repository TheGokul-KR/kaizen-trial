import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { showTicketFeedback } from "./ticketFeedback";
import { preloadDashboardPage } from "../services/dashboardPageLoaders";

const nextPages = {
  "/hod": ["/hod/settings", "/hod/tickets/new", "/hod/tickets/:id"],
  "/technician": ["/technician/settings", "/technician/complaint/:id", "/technician/radar"],
};

export default function DashboardEntry({ children }) {
  const { key, pathname, state } = useLocation();

  useEffect(() => {
    const pages = nextPages[pathname];
    if (!pages || !window.requestIdleCallback) return;
    const idle = window.requestIdleCallback(() => pages.forEach(preloadDashboardPage));
    return () => window.cancelIdleCallback(idle);
  }, [pathname]);

  useEffect(() => {
    if (!state?.signedIn || sessionStorage.getItem("kaizen_dashboard_entry") === key) return;
    sessionStorage.setItem("kaizen_dashboard_entry", key);
    showTicketFeedback("entered");
  }, [key, state]);

  return children;
}
