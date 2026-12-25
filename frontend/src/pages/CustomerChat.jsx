import { useState, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { Send, Sparkles, UtensilsCrossed, X, Gift, ShoppingBag, MapPin, Clock, ArrowLeft } from 'lucide-react';
import './CustomerChat.css';

export default function CustomerChat() {
  const { slug } = useParams();
  const [cafe, setCafe] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    axios.get(`https://website-builder-122.onrender.com/api/cafes/${slug}`).then((res) => {
      const data = res.data;
      setCafe(data);
      setMessages([
        {
          role: 'model',
          text: `Welcome to ${data.name} ✨\nOrder directly at real menu prices (0% extra app fees!).\n\n🎁 Free ${data.freeGiftItem} on orders above ₹${data.freeGiftThreshold}.\n\nWhat would you like to order today?`
        }
      ]);
    });
  }, [slug]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (customText) => {
    const text = (customText ?? input).trim();
    if (!text || loading || !cafe) return;

    const updated = [...messages, { role: 'user', text }];
    setMessages(updated);
    setInput('');
    setLoading(true);

    try {
      const res = await axios.post('https://website-builder-122.onrender.com/api/chat', {
        messages: updated,
        cafeSlug: cafe.slug
      });
      setMessages([...updated, { role: 'model', text: res.data.reply }]);
    } catch {
      setMessages([...updated, { role: 'model', text: '⚠️ Connection issue. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  if (!cafe) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading Café...</div>;

  const availableMenu = (cafe.menu || []).filter((item) => item.available);

  return (
    <div className="storefront-shell">
      <nav className="top-navbar">
        <div className="nav-inner">
          <div className="brand-block">
            <Link to="/" style={{ color: '#111', display: 'flex', alignItems: 'center' }}><ArrowLeft size={18} /></Link>
            <span className="live-dot" />
            <div>
              <h1 className="brand-title">{cafe.name}</h1>
              <p className="brand-meta">
                <span><MapPin size={12} /> {cafe.address}</span>
                <span>•</span>
                <span><Clock size={12} /> {cafe.timings}</span>
              </p>
            </div>
          </div>

          <button className="mobile-menu-trigger" onClick={() => setShowMobileMenu(true)}>
            <UtensilsCrossed size={14} /> Menu
          </button>
        </div>
      </nav>

      <div className="offer-banner">
        <Gift size={15} color="#D4AF37" />
        <span>Free <strong>{cafe.freeGiftItem}</strong> on direct orders above <strong>₹{cafe.freeGiftThreshold}</strong></span>
      </div>

      <main className="main-workspace">
        <aside className="desktop-menu-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <ShoppingBag size={18} color="#C59B27" />
              <h2>Direct Menu</h2>
            </div>
            <span className="price-badge">15–20% Lower Than Apps</span>
          </div>

          <div className="desktop-menu-list" style={{ marginTop: '14px' }}>
            {availableMenu.map((item, idx) => (
              <div key={item._id || idx} className="menu-item-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <img
                    src={item.image || 'https://unsplash.com'}
                    alt={item.name}
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      border: '1px solid rgba(197, 155, 39, 0.35)',
                      flexShrink: 0
                    }}
                  />
                  <div>
                    <p className="menu-item-name">{item.name}</p>
                    <p className="menu-item-cat">{item.category}</p>
                  </div>
                </div>
                <div className="menu-item-right">
                  <span className="menu-item-price">₹{item.price}</span>
                  <button className="add-item-btn" onClick={() => sendMessage(`Add 1 ${item.name}`)}>+ Add</button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="chat-panel">
          <div className="chat-panel-header">
            <div>
              <span className="chat-kicker">AI Order Concierge</span>
              <h2 className="chat-heading" style={{ color: '#fff' }}>Chat to Order in 10 Seconds</h2>
            </div>
            <span className="lang-pill">EN • HI • ODIA</span>
          </div>

          <div className="chat-stream">
            {messages.map((msg, idx) => (
              <div key={idx} className={`msg-row ${msg.role}`}>
                <div className={`msg-bubble ${msg.role}`}>{msg.text}</div>
              </div>
            ))}
            {loading && (
              <div className="msg-row model">
                <div className="typing-badge"><Sparkles size={14} /> Typing...</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); sendMessage(); }}>
            <input
              type="text"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your order (e.g., 2 Paneer Roll)..."
            />
            <button type="submit" className="send-btn" disabled={loading || !input.trim()}>
              <Send size={17} />
            </button>
          </form>
        </section>
      </main>

      {showMobileMenu && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <div className="modal-title"><ShoppingBag size={17} color="#C59B27" /><span>Direct Menu</span></div>
              <button className="close-btn" onClick={() => setShowMobileMenu(false)}><X size={16} /></button>
            </div>
            <div className="modal-list">
              {availableMenu.map((item, idx) => (
                <div key={item._id || idx} className="menu-item-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <img
                      src={item.image || 'https://unsplash.com'}
                      alt={item.name}
                      style={{
                        width: '50px',
                        height: '50px',
                        borderRadius: '10px',
                        objectFit: 'cover',
                        border: '1px solid rgba(197, 155, 39, 0.35)',
                        flexShrink: 0
                      }}
                    />
                    <div>
                      <p className="menu-item-name">{item.name}</p>
                      <p className="menu-item-cat">{item.category}</p>
                    </div>
                  </div>
                  <div className="menu-item-right">
                    <span className="menu-item-price">₹{item.price}</span>
                    <button
                      className="add-item-btn"
                      onClick={() => { setShowMobileMenu(false); sendMessage(`Add 1 ${item.name}`); }}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
