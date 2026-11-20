import { useState } from "react";
import { useNavigate } from "react-router-dom";

function NotificationBell({ complaints = [] }) {
  const [open, setOpen]       = useState(false);
  const [seenIds, setSeenIds] = useState(() =>
    JSON.parse(localStorage.getItem("seen_notifications") || "[]")
  );
  const navigate = useNavigate();

  // Use the complaints passed from dashboard — no extra API call
  const items = [...complaints]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  const unread = items.filter(c => !seenIds.includes(c._id));

  const markSeen = (id) => {
    const updated = [...new Set([...seenIds, id])];
    setSeenIds(updated);
    localStorage.setItem("seen_notifications", JSON.stringify(updated));
  };

  const handleOpen = (id) => {
    markSeen(id);
    setOpen(false);
    navigate(`/technician/complaint/${id}`);
  };

  const markAllSeen = () => {
    const updated = [...new Set([...seenIds, ...items.map(c => c._id)])];
    setSeenIds(updated);
    localStorage.setItem("seen_notifications", JSON.stringify(updated));
  };

  const statusColor = (s) => {
    if (s === "Pending")     return "#f59e0b";
    if (s === "In Progress") return "#38bdf8";
    if (s === "Resolved")    return "#22c55e";
    return "#666";
  };

  const timeAgo = (date) => {
    if (!date) return "";
    const diff = new Date() - new Date(date);
    const mins = Math.floor(diff / 60000);
    const hrs  = Math.floor(mins / 60);
    const days = Math.floor(hrs / 24);
    if (days > 0) return `${days}d ago`;
    if (hrs > 0)  return `${hrs}h ago`;
    return `${mins}m ago`;
  };

  return (
    <div style={{ position: "relative" }}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: "36px",
          height: "36px",
          background: open ? "rgba(251,146,60,0.12)" : "rgba(255,255,255,0.04)",
          border: `1px solid ${open ? "rgba(251,146,60,0.4)" : "rgba(255,255,255,0.08)"}`,
          borderRadius: "10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          position: "relative",
          transition: "all 0.15s",
          flexShrink: 0
        }}
        onMouseEnter={e => {
          if (!open) {
            e.currentTarget.style.borderColor = "rgba(251,146,60,0.4)";
            e.currentTarget.style.background = "rgba(251,146,60,0.08)";
          }
        }}
        onMouseLeave={e => {
          if (!open) {
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
            e.currentTarget.style.background = "rgba(255,255,255,0.04)";
          }
        }}
      >
        <span style={{ fontSize: "15px", lineHeight: 1 }}>🔔</span>
        {unread.length > 0 && (
          <span style={{
            position: "absolute",
            top: "-4px",
            right: "-4px",
            background: "#ff4444",
            color: "#fff",
            fontSize: "8px",
            fontWeight: 700,
            fontFamily: "'Space Mono', monospace",
            borderRadius: "999px",
            padding: "1px 5px",
            minWidth: "16px",
            textAlign: "center",
            lineHeight: "14px",
            border: "1.5px solid #0a0a0f"
          }}>
            {unread.length}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <>
          {/* Backdrop */}
          <div
            style={{ position: "fixed", inset: 0, zIndex: 140 }}
            onClick={() => setOpen(false)}
          />

          {/* Panel */}
          <div style={{
            position: "fixed",
            top: "68px",
            right: "12px",
            width: "300px",
            background: "#0f0f17",
            border: "1px solid rgba(251,146,60,0.2)",
            borderRadius: "16px",
            zIndex: 150,
            maxHeight: "420px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 24px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(251,146,60,0.08)",
            overflow: "hidden"
          }}>

            {/* Header */}
            <div style={{
              padding: "14px 16px",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "rgba(251,146,60,0.05)",
              flexShrink: 0
            }}>
              <div>
                <div style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: "9px",
                  color: "#fb923c",
                  letterSpacing: "0.2em",
                  fontWeight: 700
                }}>
                  NOTIFICATIONS
                </div>
                <div style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: "8px",
                  color: "#444",
                  letterSpacing: "0.1em",
                  marginTop: "2px"
                }}>
                  {unread.length > 0 ? `${unread.length} UNREAD` : "ALL CAUGHT UP"}
                </div>
              </div>
              {unread.length > 0 && (
                <button
                  onClick={e => { e.stopPropagation(); markAllSeen(); }}
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: "8px",
                    color: "#fb923c",
                    background: "rgba(251,146,60,0.1)",
                    border: "1px solid rgba(251,146,60,0.2)",
                    borderRadius: "6px",
                    padding: "4px 8px",
                    cursor: "pointer",
                    letterSpacing: "0.1em",
                    fontWeight: 700
                  }}
                >
                  MARK ALL READ
                </button>
              )}
            </div>

            {/* Items */}
            <div style={{ overflowY: "auto", flex: 1 }}>
              {items.length === 0 ? (
                <div style={{
                  padding: "32px 16px",
                  textAlign: "center",
                  fontFamily: "'Space Mono', monospace",
                  fontSize: "9px",
                  color: "#333",
                  letterSpacing: "0.2em"
                }}>
                  NO ACTIVE JOBS
                </div>
              ) : (
                items.map((c, i) => {
                  const isUnread = !seenIds.includes(c._id);
                  const sc = statusColor(c.status);
                  return (
                    <div
                      key={c._id}
                      onClick={() => handleOpen(c._id)}
                      style={{
                        padding: "12px 16px",
                        borderBottom: i < items.length - 1
                          ? "1px solid rgba(255,255,255,0.04)"
                          : "none",
                        cursor: "pointer",
                        background: isUnread
                          ? "rgba(251,146,60,0.04)"
                          : "transparent",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        transition: "background 0.15s"
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}
                      onMouseLeave={e => e.currentTarget.style.background = isUnread ? "rgba(251,146,60,0.04)" : "transparent"}
                    >
                      {/* Unread dot */}
                      <div style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: isUnread ? "#fb923c" : "rgba(255,255,255,0.08)",
                        flexShrink: 0,
                        boxShadow: isUnread ? "0 0 6px rgba(251,146,60,0.6)" : "none"
                      }} />

                      {/* Room chip */}
                      <div style={{
                        minWidth: "38px",
                        height: "38px",
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.07)",
                        borderRadius: "9px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0
                      }}>
                        <div style={{
                          fontFamily: "'Space Mono', monospace",
                          fontSize: "6px",
                          color: "#444",
                          letterSpacing: "0.1em"
                        }}>RM</div>
                        <div style={{
                          fontFamily: "'Space Mono', monospace",
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#fff",
                          lineHeight: 1
                        }}>
                          {c.roomNumber}
                        </div>
                      </div>

                      {/* Content */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "3px" }}>
                          <span style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: "8px",
                            fontWeight: 700,
                            color: sc,
                            letterSpacing: "0.08em"
                          }}>
                            {c.status.toUpperCase()}
                          </span>
                          <span style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: "8px",
                            color: "#333",
                            marginLeft: "auto"
                          }}>
                            {timeAgo(c.createdAt)}
                          </span>
                        </div>
                        <div style={{
                          fontFamily: "'DM Sans', sans-serif",
                          fontSize: "12px",
                          color: isUnread ? "#ccc" : "#555",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          fontWeight: isUnread ? 500 : 400
                        }}>
                          {c.complaintText}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div style={{
              padding: "10px 16px",
              borderTop: "1px solid rgba(255,255,255,0.04)",
              background: "rgba(0,0,0,0.2)",
              flexShrink: 0
            }}>
              <div style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: "8px",
                color: "#2a2a3a",
                letterSpacing: "0.15em",
                textAlign: "center"
              }}>
                {items.length} ACTIVE JOB{items.length !== 1 ? "S" : ""} · LIVE SYNC
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default NotificationBell;