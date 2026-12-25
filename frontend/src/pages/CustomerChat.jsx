import { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";

const API_URL = "https://website-builder-122.onrender.com";

export default function CustomerChat({ orderId, cafeName = "Cafe", initialMessages = [] }) {
  const [messages, setMessages] = useState(initialMessages);
  const [orderStatus, setOrderStatus] = useState("new");
  const [riderPhone, setRiderPhone] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const loadOrderThread = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await axios.get(`${API_URL}/api/orders/${orderId}`, {
        withCredentials: true,
      });
      const order = res.data?.order || res.data;
      if (!order) return;
      setMessages(Array.isArray(order.messages) ? order.messages : []);
      if (order.status) setOrderStatus(order.status);
      if (order.riderPhone) setRiderPhone(order.riderPhone);
    } catch {
      try {
        const trackRes = await axios.get(`${API_URL}/api/track/${orderId}`);
        const order = trackRes.data?.order;
        if (order) {
          if (order.status) setOrderStatus(order.status);
          if (order.riderPhone) setRiderPhone(order.riderPhone);
        }
      } catch {
        // Keep existing UI state on transient network errors
      }
    }
  }, [orderId]);

  useEffect(() => {
    loadOrderThread();
    const timer = setInterval(loadOrderThread, 5000);
    return () => clearInterval(timer);
  }, [loadOrderThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !orderId || sending) return;

    setSending(true);
    setInput("");

    const optimisticMsg = {
      _id: `temp-${Date.now()}`,
      sender: "customer",
      type: "text",
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await axios.post(
        `${API_URL}/api/orders/${orderId}/messages`,
        { sender: "customer", type: "text", text },
        { withCredentials: true }
      );
      if (Array.isArray(res.data?.messages)) {
        setMessages(res.data.messages);
      } else {
        loadOrderThread();
      }
    } catch {
      try {
        await axios.post(`${API_URL}/api/chat/${orderId}`, {
          sender: "customer",
          text,
        });
        loadOrderThread();
      } catch (err) {
        console.error("Failed to send chat message:", err);
      }
    } finally {
      setSending(false);
    }
  };

  const trackUrl = orderId ? `${window.location.origin}/track/${orderId}` : "";

  return (
    <div style={styles.wrapper}>
      <div style={styles.header}>
        <div>
          <div style={styles.title}>{cafeName} — Order Chat</div>
          <div style={styles.subtitle}>
            Status: <strong style={{ color: "#d4af37" }}>{orderStatus}</strong>
            {riderPhone ? ` • Rider: +91${riderPhone}` : ""}
          </div>
        </div>
        {trackUrl && (
          <a
            href={trackUrl}
            target="_blank"
            rel="noreferrer"
            style={styles.mapBadge}
          >
            Live Map
          </a>
        )}
      </div>

      <div style={styles.feed}>
        {messages.length === 0 ? (
          <div style={styles.empty}>
            No updates yet. Dispatching or messages from the cafe will appear here.
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isCustomer = msg.sender === "customer";
            const isTracking = msg.type === "live_tracking";

            if (isTracking) {
              const cardTrackUrl = msg.trackUrl || trackUrl;
              return (
                <div key={msg._id || idx} style={styles.trackingCard}>
                  <div style={styles.trackingBadge}>RIDER DISPATCHED</div>
                  <p style={styles.trackingText}>
                    {msg.text ||
                      "Your rider is on the way! Tap below to watch live GPS on the map."}
                  </p>
                  {msg.customerLocation?.lat != null && (
                    <div style={styles.coordsNote}>
                      Destination locked: {Number(msg.customerLocation.lat).toFixed(4)},{" "}
                      {Number(msg.customerLocation.lng).toFixed(4)}
                    </div>
                  )}
                  {cardTrackUrl && (
                    <a
                      href={cardTrackUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={styles.trackingLink}
                    >
                      Track Rider Live →
                    </a>
                  )}
                </div>
              );
            }

            return (
              <div
                key={msg._id || idx}
                style={{
                  ...styles.bubble,
                  ...(isCustomer ? styles.customerBubble : styles.systemBubble),
                }}
              >
                <div style={styles.senderLabel}>
                  {isCustomer ? "You" : msg.sender === "rider" ? "Rider" : "Cafe"}
                </div>
                <div style={styles.bubbleText}>{msg.text}</div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} style={styles.form}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message the cafe or rider..."
          style={styles.input}
        />
        <button type="submit" disabled={sending} style={styles.sendBtn}>
          {sending ? "..." : "Send"}
        </button>
      </form>
    </div>
  );
}

const styles = {
  wrapper: {
    display: "flex",
    flexDirection: "column",
    height: "460px",
    backgroundColor: "#111113",
    border: "1px solid #27272a",
    borderRadius: "12px",
    overflow: "hidden",
    color: "#f5f5f5",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 16px",
    borderBottom: "1px solid #27272a",
    backgroundColor: "#151518",
  },
  title: { fontWeight: 700, fontSize: "15px", color: "#d4af37" },
  subtitle: { fontSize: "12px", color: "#a1a1aa", marginTop: "2px" },
  mapBadge: {
    padding: "6px 12px",
    borderRadius: "8px",
    backgroundColor: "#d4af37",
    color: "#111111",
    fontWeight: 700,
    fontSize: "12px",
    textDecoration: "none",
  },
  feed: {
    flex: 1,
    overflowY: "auto",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  empty: { color: "#71717a", fontSize: "13px", textAlign: "center", marginTop: "32px" },
  trackingCard: {
    backgroundColor: "#18181b",
    border: "1px solid #d4af37",
    borderRadius: "10px",
    padding: "12px",
  },
  trackingBadge: {
    display: "inline-block",
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "0.06em",
    color: "#111111",
    backgroundColor: "#d4af37",
    padding: "2px 8px",
    borderRadius: "999px",
    marginBottom: "6px",
  },
  trackingText: { margin: "0 0 6px", fontSize: "13px", color: "#f4f4f5" },
  coordsNote: { fontSize: "11px", color: "#a1a1aa", marginBottom: "8px" },
  trackingLink: {
    display: "inline-block",
    color: "#d4af37",
    fontWeight: 700,
    fontSize: "13px",
    textDecoration: "none",
  },
  bubble: {
    maxWidth: "82%",
    padding: "10px 12px",
    borderRadius: "10px",
    fontSize: "13px",
  },
  customerBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#27272a",
    border: "1px solid #d4af37",
  },
  systemBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#18181b",
    border: "1px solid #27272a",
  },
  senderLabel: { fontSize: "10px", color: "#a1a1aa", marginBottom: "3px", fontWeight: 700 },
  bubbleText: { color: "#f5f5f5", whiteSpace: "pre-wrap" },
  form: {
    display: "flex",
    gap: "8px",
    padding: "10px 12px",
    borderTop: "1px solid #27272a",
    backgroundColor: "#151518",
  },
  input: {
    flex: 1,
    padding: "9px 12px",
    borderRadius: "8px",
    border: "1px solid #3f3f46",
    backgroundColor: "#09090b",
    color: "#ffffff",
    fontSize: "13px",
  },
  sendBtn: {
    padding: "9px 16px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#d4af37",
    color: "#111111",
    fontWeight: 700,
    cursor: "pointer",
  },
};