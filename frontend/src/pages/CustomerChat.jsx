import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import "./CustomerChat.css";

const API_BASE = "https://website-builder-122.onrender.com/api";
const BACKEND_ORIGIN = "https://website-builder-122.onrender.com";

const toSafeImageUrl = (url = "") => {
  if (!url) return "";
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (url.startsWith("/uploads/")) return `${BACKEND_ORIGIN}${url}`;
  return url.replace(/^http:\/\//i, "https://");
};

export default function CustomerChat() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const tableNumber = searchParams.get("table")?.trim() || null;

  const [cafe, setCafe] = useState(null);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const fetchCafe = async () => {
      if (!slug) {
        setError("No cafe slug found in URL.");
        return;
      }

      try {
        setError("");
        setCafe(null);
        const res = await axios.get(`${API_BASE}/cafes/${encodeURIComponent(slug)}`);
        setCafe(res.data);

        const welcomeText = tableNumber
          ? `Welcome to ${res.data.name}! You're ordering from Table ${tableNumber}. What would you like to have today?`
          : `Welcome to ${res.data.name}! What would you like to order today?`;

        setMessages([{ role: "model", text: welcomeText }]);
      } catch (err) {
        const msg =
          err.response?.data?.error ||
          `Could not load cafe "${slug}" (HTTP ${err.response?.status || "network error"}).`;
        setError(msg);
        console.error("Failed to load cafe:", err);
      }
    };

    fetchCafe();
  }, [slug, tableNumber]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading || !cafe) return;

    const updated = [...messages, { role: "user", text: trimmed }];
    setMessages(updated);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE}/chat`, {
        cafeSlug: cafe.slug || slug,
        messages: updated,
        tableNumber,
      });

      setMessages([...updated, { role: "model", text: res.data.reply }]);
    } catch (err) {
      const serverMsg = err.response?.data?.reply || err.response?.data?.error;
      setMessages([
        ...updated,
        {
          role: "model",
          text: serverMsg || "⚠️ Connection issue. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <div>
          <h2>{error ? "Cafe Not Found" : cafe ? cafe.name : "Loading..."}</h2>
          {tableNumber && !error && (
            <span className="table-badge">Table #{tableNumber}</span>
          )}
          {error && (
            <p style={{ fontSize: 12, color: "#c0392b", marginTop: 4 }}>{error}</p>
          )}
        </div>
      </div>

      {cafe?.menu?.length > 0 && (
        <div className="menu-strip">
          {cafe.menu
            .filter((item) => item.available !== false)
            .map((item, idx) => (
              <button
                key={idx}
                type="button"
                className="menu-chip"
                onClick={() => setInput(`Add 1 ${item.name}`)}
              >
                {item.image && <img src={toSafeImageUrl(item.image)} alt={item.name} />}
                <span>
                  {item.name} — ₹{item.price}
                </span>
              </button>
            ))}
        </div>
      )}

      <div className="chat-messages">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`msg ${m.role === "user" ? "msg-user" : "msg-model"}`}
          >
            {m.text}
          </div>
        ))}
        {loading && <div className="msg msg-model">Typing...</div>}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder={
            cafe
              ? "Type your order (English / Hindi / Odia)..."
              : error
              ? "Cafe unavailable"
              : "Loading cafe menu..."
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!cafe || loading}
        />
        <button type="submit" disabled={!cafe || loading}>
          Send
        </button>
      </form>
    </div>
  );
}