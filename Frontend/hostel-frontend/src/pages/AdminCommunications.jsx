import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../services/api";

const AdminCommunications = () => {
  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [selectedMessage, setSelectedMessage] = useState(null);
  const [conversation, setConversation] = useState([]);

  const [replyText, setReplyText] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // ==========================================================
  // LOAD INBOX
  // ==========================================================

  const loadInbox = async () => {
    try {
      setLoading(true);

      const [inboxResponse, unreadResponse] =
        await Promise.all([
          api.get("/management-messages/inbox", { params: { page } }),
          api.get("/management-messages/unread-count"),
        ]);

      setMessages(inboxResponse.data?.messages || []);
      setHasMore(Boolean(inboxResponse.data?.hasMore));
      setUnreadCount(unreadResponse.data?.count || 0);
    } catch (error) {
      console.error(error);

      toast.error(
        error.response?.data?.message ||
          "Failed to load communications"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInbox();
  }, [page]);

  // ==========================================================
  // OPEN MESSAGE
  // ==========================================================

  const openMessage = async (message) => {
    try {
      const response = await api.get(
        `/management-messages/${message._id}`
      );

      const fullMessage = response.data?.message || response.data;

      setSelectedMessage(fullMessage);

      // Refresh conversation
      const conversationResponse =
        await api.get(
          `/management-messages/${message._id}/conversation`
        );

      setConversation(
        conversationResponse.data?.messages || []
      );

      await loadInbox();
    } catch (error) {
      console.error(error);

      toast.error(
        error.response?.data?.message ||
          "Failed to open message"
      );
    }
  };

  // ==========================================================
  // ACKNOWLEDGE
  // ==========================================================

  const acknowledgeMessage = async () => {
    if (!selectedMessage) return;

    try {
      setActionLoading(true);

      const response = await api.patch(
        `/management-messages/${selectedMessage._id}/acknowledge`
      );

      const updated =
        response.data?.message || response.data;

      setSelectedMessage(updated);

      toast.success("Message acknowledged");

      await loadInbox();
    } catch (error) {
      console.error(error);

      toast.error(
        error.response?.data?.message ||
          "Failed to acknowledge message"
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================================
  // REPLY
  // ==========================================================

  const sendReply = async () => {
    if (!selectedMessage) return;

    if (!replyText.trim()) {
      toast.error("Please enter a reply");
      return;
    }

    try {
      setActionLoading(true);

      await api.post(
        `/management-messages/${selectedMessage._id}/reply`,
        {
          message: replyText.trim(),
        }
      );

      setReplyText("");

      toast.success("Reply sent");

      const conversationResponse =
        await api.get(
          `/management-messages/${selectedMessage._id}/conversation`
        );

      setConversation(
        conversationResponse.data?.messages || []
      );

      await loadInbox();
    } catch (error) {
      console.error(error);

      toast.error(
        error.response?.data?.message ||
          "Failed to send reply"
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================================
  // CLOSE MESSAGE
  // ==========================================================

  const closeMessage = () => {
    setSelectedMessage(null);
    setConversation([]);
    setReplyText("");
  };

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "30px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1250px",
          margin: "0 auto",
        }}
      >
        {/* HEADER */}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "20px",
            marginBottom: "28px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                color: "#111827",
                fontSize: "30px",
              }}
            >
              Communications
            </h1>

            <p
              style={{
                marginTop: "8px",
                color: "#6b7280",
              }}
            >
              Messages and instructions from Management
              Administration.
            </p>
          </div>

          <div
            style={{
              background: "#ffffff",
              borderRadius: "14px",
              padding: "14px 20px",
              boxShadow:
                "0 6px 22px rgba(0,0,0,0.06)",
            }}
          >
            <span
              style={{
                color: "#6b7280",
                fontSize: "14px",
              }}
            >
              Unread
            </span>

            <strong
              style={{
                marginLeft: "10px",
                color:
                  unreadCount > 0
                    ? "#dc2626"
                    : "#16a34a",
                fontSize: "20px",
              }}
            >
              {unreadCount}
            </strong>
          </div>
        </div>

        {/* ================================================== */}
        {/* INBOX */}
        {/* ================================================== */}

        {!selectedMessage && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: "18px",
              padding: "25px",
              boxShadow:
                "0 8px 30px rgba(0,0,0,0.06)",
            }}
          >
            <h2
              style={{
                marginTop: 0,
                color: "#111827",
              }}
            >
              Management Messages
            </h2>

            {loading ? (
              <p style={{ color: "#6b7280" }}>
                Loading messages...
              </p>
            ) : messages.length === 0 ? (
              <div
                style={{
                  padding: "45px 20px",
                  textAlign: "center",
                  color: "#6b7280",
                }}
              >
                <h3
                  style={{
                    marginBottom: "8px",
                    color: "#374151",
                  }}
                >
                  No messages
                </h3>

                <p style={{ margin: 0 }}>
                  You don't have any communication from
                  Management Administration.
                </p>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gap: "14px",
                }}
              >
                <nav aria-label="Inbox pages" className="flex items-center gap-3 px-4 py-2 text-sm">
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="underline disabled:opacity-40">Previous</button>
                  <span>Page {page}</span>
                  <button type="button" disabled={!hasMore} onClick={() => setPage(page + 1)} className="underline disabled:opacity-40">Next</button>
                </nav>

                {messages.map((message) => {
                  const unread = !message.isRead;

                  return (
                    <button
                      key={message._id}
                      onClick={() =>
                        openMessage(message)
                      }
                      style={{
                        width: "100%",
                        textAlign: "left",
                        border: unread
                          ? "1px solid #bfdbfe"
                          : "1px solid #e5e7eb",
                        background: unread
                          ? "#eff6ff"
                          : "#ffffff",
                        borderRadius: "14px",
                        padding: "18px",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent:
                            "space-between",
                          gap: "15px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "9px",
                            }}
                          >
                            {unread && (
                              <span
                                style={{
                                  width: "9px",
                                  height: "9px",
                                  borderRadius: "50%",
                                  background:
                                    "#2563eb",
                                  display:
                                    "inline-block",
                                }}
                              />
                            )}

                            <strong
                              style={{
                                color: "#111827",
                                fontSize: "16px",
                              }}
                            >
                              {message.subject}
                            </strong>
                          </div>

                          <div
                            style={{
                              marginTop: "7px",
                              color: "#6b7280",
                              fontSize: "13px",
                            }}
                          >
                            From:{" "}
                            {message.sender?.name ||
                              "Management Admin"}
                          </div>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            alignItems: "center",
                          }}
                        >
                          <span
                            style={{
                              padding: "5px 9px",
                              borderRadius: "7px",
                              background:
                                message.priority ===
                                "Urgent"
                                  ? "#fee2e2"
                                  : message.priority ===
                                    "Important"
                                  ? "#fef3c7"
                                  : "#f3f4f6",
                              color:
                                message.priority ===
                                "Urgent"
                                  ? "#dc2626"
                                  : message.priority ===
                                    "Important"
                                  ? "#b45309"
                                  : "#6b7280",
                              fontSize: "12px",
                              fontWeight: "700",
                            }}
                          >
                            {message.priority}
                          </span>

                          <span
                            style={{
                              fontSize: "12px",
                              color: "#9ca3af",
                            }}
                          >
                            {message.messageType}
                          </span>
                        </div>
                      </div>

                      <p
                        style={{
                          margin:
                            "13px 0 8px",
                          color: "#374151",
                          lineHeight: 1.5,
                        }}
                      >
                        {message.message}
                      </p>

                      <div
                        style={{
                          color: "#9ca3af",
                          fontSize: "12px",
                        }}
                      >
                        {message.createdAt
                          ? new Date(
                              message.createdAt
                            ).toLocaleString()
                          : ""}
                      </div>

                      {message.acknowledged && (
                        <div
                          style={{
                            marginTop: "9px",
                            color: "#16a34a",
                            fontSize: "12px",
                            fontWeight: "700",
                          }}
                        >
                          ✓ Acknowledged
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================== */}
        {/* MESSAGE DETAIL */}
        {/* ================================================== */}

        {selectedMessage && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: "18px",
              padding: "25px",
              boxShadow:
                "0 8px 30px rgba(0,0,0,0.06)",
            }}
          >
            <button
              onClick={closeMessage}
              style={{
                border: "none",
                background: "transparent",
                color: "#2563eb",
                cursor: "pointer",
                fontWeight: "600",
                padding: 0,
                marginBottom: "20px",
              }}
            >
              ← Back to Messages
            </button>

            <div
              style={{
                borderBottom:
                  "1px solid #e5e7eb",
                paddingBottom: "20px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  gap: "15px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      color: "#111827",
                    }}
                  >
                    {selectedMessage.subject}
                  </h2>

                  <p
                    style={{
                      margin:
                        "8px 0 0",
                      color: "#6b7280",
                    }}
                  >
                    From:{" "}
                    {selectedMessage.sender?.name ||
                      "Management Admin"}
                  </p>
                </div>

                <span
                  style={{
                    height: "fit-content",
                    padding: "7px 11px",
                    borderRadius: "8px",
                    background:
                      selectedMessage.priority ===
                      "Urgent"
                        ? "#fee2e2"
                        : selectedMessage.priority ===
                          "Important"
                        ? "#fef3c7"
                        : "#f3f4f6",
                    color:
                      selectedMessage.priority ===
                      "Urgent"
                        ? "#dc2626"
                        : selectedMessage.priority ===
                          "Important"
                        ? "#b45309"
                        : "#6b7280",
                    fontWeight: "700",
                    fontSize: "12px",
                  }}
                >
                  {selectedMessage.priority}
                </span>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  padding: "18px",
                  background: "#f9fafb",
                  borderRadius: "12px",
                  lineHeight: 1.7,
                  color: "#374151",
                  whiteSpace: "pre-wrap",
                }}
              >
                {selectedMessage.message}
              </div>

              <div
                style={{
                  marginTop: "10px",
                  color: "#9ca3af",
                  fontSize: "12px",
                }}
              >
                {selectedMessage.createdAt
                  ? new Date(
                      selectedMessage.createdAt
                    ).toLocaleString()
                  : ""}
              </div>
            </div>

            {/* ACKNOWLEDGE */}

            {!selectedMessage.acknowledged && (
              <div
                style={{
                  padding:
                    "18px 0",
                  borderBottom:
                    "1px solid #e5e7eb",
                }}
              >
                <button
                  onClick={
                    acknowledgeMessage
                  }
                  disabled={actionLoading}
                  style={{
                    padding:
                      "11px 18px",
                    border: "none",
                    borderRadius: "9px",
                    background:
                      "#16a34a",
                    color: "#ffffff",
                    fontWeight: "700",
                    cursor:
                      actionLoading
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      actionLoading
                        ? 0.7
                        : 1,
                  }}
                >
                  {actionLoading
                    ? "Processing..."
                    : "✓ Acknowledge Message"}
                </button>
              </div>
            )}

            {selectedMessage.acknowledged && (
              <div
                style={{
                  marginTop: "18px",
                  padding: "12px 15px",
                  background: "#f0fdf4",
                  color: "#15803d",
                  borderRadius: "10px",
                  fontSize: "14px",
                  fontWeight: "600",
                }}
              >
                ✓ Message acknowledged
              </div>
            )}

            {/* ================================================== */}
            {/* CONVERSATION */}
            {/* ================================================== */}

            <div
              style={{
                marginTop: "25px",
              }}
            >
              <h3
                style={{
                  color: "#111827",
                  marginBottom: "15px",
                }}
              >
                Conversation
              </h3>

              {conversation.length === 0 ? (
                <p
                  style={{
                    color: "#9ca3af",
                  }}
                >
                  No replies yet.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: "12px",
                  }}
                >
                  {conversation.map(
                    (item) => {
                      const isAdmin =
                        String(
                          item.senderRole
                        ).toLowerCase() ===
                        "admin";

                      return (
                        <div
                          key={item._id}
                          style={{
                            padding: "15px",
                            borderRadius:
                              "12px",
                            background:
                              isAdmin
                                ? "#f0fdf4"
                                : "#f3f4f6",
                            border:
                              "1px solid #e5e7eb",
                          }}
                        >
                          <div
                            style={{
                              display:
                                "flex",
                              justifyContent:
                                "space-between",
                              gap: "10px",
                              marginBottom:
                                "7px",
                            }}
                          >
                            <strong
                              style={{
                                color:
                                  "#111827",
                                fontSize:
                                  "14px",
                              }}
                            >
                              {item.sender
                                ?.name ||
                                (isAdmin
                                  ? "Admin"
                                  : "Management Admin")}
                            </strong>

                            <span
                              style={{
                                color:
                                  "#9ca3af",
                                fontSize:
                                  "11px",
                              }}
                            >
                              {item.createdAt
                                ? new Date(
                                    item.createdAt
                                  ).toLocaleString()
                                : ""}
                            </span>
                          </div>

                          <div
                            style={{
                              color:
                                "#374151",
                              lineHeight:
                                1.6,
                              whiteSpace:
                                "pre-wrap",
                            }}
                          >
                            {item.message}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>

            {/* ================================================== */}
            {/* REPLY */}
            {/* ================================================== */}

            <div
              style={{
                marginTop: "25px",
                paddingTop: "22px",
                borderTop:
                  "1px solid #e5e7eb",
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  color: "#111827",
                }}
              >
                Reply to Management
              </h3>

              <textarea
                value={replyText}
                onChange={(event) =>
                  setReplyText(
                    event.target.value
                  )
                }
                placeholder="Write your response..."
                rows={5}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "12px",
                  border:
                    "1px solid #d1d5db",
                  borderRadius: "10px",
                  resize: "vertical",
                  fontFamily:
                    "Arial, sans-serif",
                  fontSize: "14px",
                  outline: "none",
                }}
              />

              <button
                onClick={sendReply}
                disabled={actionLoading}
                style={{
                  marginTop: "12px",
                  padding:
                    "11px 20px",
                  border: "none",
                  borderRadius: "9px",
                  background: "#111827",
                  color: "#ffffff",
                  fontWeight: "700",
                  cursor:
                    actionLoading
                      ? "not-allowed"
                      : "pointer",
                  opacity:
                    actionLoading
                      ? 0.7
                      : 1,
                }}
              >
                {actionLoading
                  ? "Sending..."
                  : "Send Reply"}
              </button>
            </div>
          </div>
        )}

        {/* FOOTER */}

        <div
          style={{
            textAlign: "center",
            marginTop: "30px",
            color: "#9ca3af",
            fontSize: "12px",
          }}
        >
          Developed by Gokul Krishna K.R, Muhammed
          Faris E.M, Nikhil Krishnan B, Nidha T.N
          <br />
          Department of CSE | 2023–2027
        </div>
      </div>
    </div>
  );
};

export default AdminCommunications;