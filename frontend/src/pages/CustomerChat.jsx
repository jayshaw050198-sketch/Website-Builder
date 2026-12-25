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
      const res = await axios.get(`${API_URL}/api/orders/${orderId}`, { withCredentials: true });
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
        // ignore transient network errors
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

    setMessages((prev) => [
      ...prev,
      {
        _id: `temp-${Date.now()}`,
        sender: "customer",
        type: "text",
        text,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await axios.post(
        `${API_URL}/api/orders/${orderId}/messages`,
        { sender: "customer", type: "text", text },
        { withCredentials: true }
      );
      if (Array.isArray(res.data?.messages)) setMessages(res.data.messages);
      else loadOrderThread();
    } catch {
      try {
        await axios.post(`${API_URL}/api/chat/${orderId}`, { sender: "customer", text });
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
    <div className="chat-wrapper">
      <div className="chat-header">
        <div>
          <div className="chat-title">{cafeName} — Order Chat</div>
          <div className="chat-subtitle">
            Status: <strong>{orderStatus}</strong>
            {riderPhone ? ` • Rider: +91${riderPhone}` : ""}
          </div>
        </div>
        {trackUrl && (
          <a className="chat-map-link" href={trackUrl} target="_blank" rel="noreferrer">
            Live Map
          </a>
        )}
      </div>

      <div className="chat-feed">
        {messages.length === 0 ? (
          <div className="chat-empty">
            No updates yet. Dispatching or messages from the cafe will appear here.
          </div>
        ) : (
          messages.map((msg, idx) => {
            if (msg.type === "live_tracking") {
              const cardTrackUrl = msg.trackUrl || trackUrl;
              return (
                <div key={msg._id || idx} className="chat-tracking-card">
                  <span className="chat-tracking-badge">RIDER DISPATCHED</span>
                  <p>{msg.text || "Your rider is on the way!"}</p>
                  {msg.customerLocation?.lat != null && (
                    <div className="chat-coords">
                      Destination locked: {Number(msg.customerLocation.lat).toFixed(4)},{" "}
                      {Number(msg.customerLocation.lng).toFixed(4)}
                    </div>
                  )}
                  {cardTrackUrl && (
                    <a href={cardTrackUrl} target="_blank" rel="noreferrer">
                      Track Rider Live →
                    </a>
                  )}
                </div>
              );
            }

            const isCustomer = msg.sender === "customer";
            return (
              <div
                key={msg._id || idx}
                className={`chat-bubble ${isCustomer ? "customer" : "system"}`}
              >
                <div className="chat-sender">
                  {isCustomer ? "You" : msg.sender === "rider" ? "Rider" : "Cafe"}
                </div>
                <div className="chat-text">{msg.text}</div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-form" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message the cafe or rider..."
        />
        <button type="submit" disabled={sending}>
          {sending ? "..." : "Send"}
        </button>
      </form>
    </div>
  );
}