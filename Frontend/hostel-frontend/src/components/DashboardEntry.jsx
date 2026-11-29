import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { showTicketFeedback } from "./ticketFeedback";

export default function DashboardEntry({ children }) {
  const { key, state } = useLocation();

  useEffect(() => {
    if (!state?.signedIn || sessionStorage.getItem("kaizen_dashboard_entry") === key) return;
    sessionStorage.setItem("kaizen_dashboard_entry", key);
    showTicketFeedback("entered");
  }, [key, state]);

  return children;
}
