import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import "./CustomerChat.css";

const API_BASE = "https://website-builder-122.onrender.com/api";

export default function CustomerChat() {
  const { cafeSlug } = useParams();
  const [searchParams] = useSearchParams();
  const tableNumber = searchParams.get("table");

  const [cafe, setCafe] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const fetchCafe = async () => {
      try {
        const res = await axios.get(`${API_BASE}/cafes/${cafeSlug}`);
        setCafe(res.data);

        const welcomeText = tableNumber
          ? `Welcome to ${res.data.name}! You're ordering from Table ${tableNumber}. What would you like to have today?`
          : `Welcome to ${res.data.name}! What would you like to order today?`;

        setMessages([{ role: "model", text: welcomeText }]);
      } catch (err) {
        console.error("Failed to load cafe:", err);
      }
    };
    fetchCafe();
  }, [cafeSlug, tableNumber]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const updated = [...messages, { role: "user", text: trimmed }];
    setMessages(updated);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE}/chat`, {
        cafeSlug,
        messages: updated,
        tableNumber: tableNumber || null,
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
          <h2>{cafe ? cafe.name : "Loading..."}</h2>
          {tableNumber && <span className="table-badge">Table #{tableNumber}</span>}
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
                {item.image && <img src={item.image} alt={item.name} />}
                <span>
                  {item.name} — ₹{item.price}
                </span>
              </button>
            ))}
        </div>
      )}

      <div className="chat-messages">
        {messages.map((m, idx) => (
          <div key={idx} className={`msg ${m.role === "user" ? "msg-user" : "msg-model"}`}>
            {m.text}
          </div>
        ))}
        {loading && <div className="msg msg-model">Typing...</div>}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder="Type your order (English / Hindi / Odia)..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={loading}>
          Send
        </button>
      </form>
    </div>
  );
}