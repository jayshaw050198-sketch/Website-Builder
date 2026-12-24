import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Search, MapPin, Clock, Gift, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import './CafeDirectory.css';

export default function CafeDirectory() {
  const [cafes, setCafes] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get('https://website-builder-122.onrender.com/api/cafes')
      .then((res) => setCafes(Array.isArray(res.data) ? res.data : []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = cafes.filter(
    (c) =>
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.address?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="dir-page">
      <nav className="dir-navbar">
        <div className="dir-nav-inner">
          <div className="dir-brand">
            <span className="live-dot" />
            <span className="dir-logo">Rourkela Direct</span>
          </div>
          <span className="dir-badge">
            <ShieldCheck size={14} /> 0% Commission • Real Menu Prices
          </span>
        </div>
      </nav>

      <header className="dir-hero">
        <span className="dir-kicker">Order Directly From Partner Kitchens</span>
        <h1 className="dir-title">Skip App Markups. Chat &amp; Order Direct.</h1>
        <div className="dir-search-box">
          <Search size={18} className="dir-search-icon" />
          <input
            type="text"
            placeholder="Search café name or area (e.g., Jaya Cafe, Koelnagar)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="dir-search-input"
          />
        </div>
      </header>

      <main className="dir-main">
        {loading ? (
          <div className="dir-empty">Loading partner cafés...</div>
        ) : filtered.length === 0 ? (
          <div className="dir-empty">
            No cafés onboarded yet. Add your first café in{' '}
            <Link to="/admin" style={{ color: '#9E7916', fontWeight: 700 }}>Owner Admin (/admin)</Link>.
          </div>
        ) : (
          <div className="dir-grid">
            {filtered.map((cafe) => (
              <div key={cafe._id} className="cafe-card">
                <div>
                  <img
                    src={cafe.coverImage || 'https://unsplash.com'}
                    alt={cafe.name}
                    style={{ width: '100%', height: '165px', objectFit: 'cover', borderRadius: '16px', marginBottom: '14px' }}
                  />
                  <div className="cafe-card-top">
                    <span className="cafe-pill"><Sparkles size={12} /> AI Live</span>
                    <span className="cafe-dish-count">{cafe.menu?.filter((m) => m.available).length || 0} Dishes</span>
                  </div>
                  <h2 className="cafe-card-name">{cafe.name}</h2>
                  <div className="cafe-card-details">
                    <p><MapPin size={14} color="#C59B27" /> {cafe.address}</p>
                    <p><Clock size={14} color="#C59B27" /> {cafe.timings}</p>
                  </div>
                  <div className="cafe-perk-box">
                    <Gift size={15} color="#9E7916" />
                    <span>Free <strong>{cafe.freeGiftItem}</strong> on orders ₹{cafe.freeGiftThreshold}+</span>
                  </div>
                </div>
                <Link to={`/${cafe.slug}`} className="cafe-order-btn">
                  Order Direct via AI Chat <ArrowRight size={16} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
