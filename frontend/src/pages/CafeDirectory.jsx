import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { MapPin, Clock, Sparkles, ArrowRight, QrCode } from "lucide-react";
import "./CafeDirectory.css";

const API_BASE = "https://website-builder-122.onrender.com/api";
const BACKEND_ORIGIN = "https://website-builder-122.onrender.com";

const toSafeImageUrl = (url = "") => {
  if (!url) return "";
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (url.startsWith("/uploads/")) return `${BACKEND_ORIGIN}${url}`;
  return url.replace(/^http:\/\//i, "https://");
};

export default function CafeDirectory() {
  const [cafes, setCafes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadCafes = async () => {
      try {
        setError("");
        const res = await axios.get(`${API_BASE}/cafes`);
        if (!active) return;
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.cafes)
          ? res.data.cafes
          : [];
        setCafes(list);
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.error || "Could not load cafes right now.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCafes();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="directory-page">
      <header className="directory-header">
        <div className="directory-kicker">Rourkela Direct Ordering</div>
        <h1 className="directory-title">Get Food in a Affortable price...</h1>
        <p className="directory-subtitle">
          Order directly via AI concierge for dine-in QR tables or local delivery.
        </p>
      </header>

      {error && <div className="directory-error">{error}</div>}

      {loading ? (
        <div className="directory-loading">Loading cafés...</div>
      ) : cafes.length === 0 ? (
        <div className="directory-empty">No cafés listed yet.</div>
      ) : (
        <main className="directory-grid">
          {cafes.map((cafe, idx) => {
            const slug = String(cafe.slug || "").trim();
            const imageSrc = toSafeImageUrl(
              cafe.coverImage || cafe.image || cafe.logo || cafe.menu?.[0]?.image || ""
            );

            return (
              <article key={cafe._id || slug || idx} className="cafe-card">
                {imageSrc && (
                  <div className="cafe-card-media">
                    <img src={imageSrc} alt={cafe.name || "Café"} loading="lazy" />
                  </div>
                )}

                <div className="cafe-card-body">
                  <div className="cafe-card-top">
                    <h2 className="cafe-name">{cafe.name}</h2>
                    {cafe.freeGiftItem && cafe.freeGiftThreshold ? (
                      <span className="cafe-perk">
                        <Sparkles size={13} /> Free {cafe.freeGiftItem} ₹{cafe.freeGiftThreshold}+
                      </span>
                    ) : null}
                  </div>

                  {cafe.address && (
                    <div className="cafe-meta">
                      <MapPin size={14} />
                      <span>{cafe.address}</span>
                    </div>
                  )}

                  {cafe.timings && (
                    <div className="cafe-meta">
                      <Clock size={14} />
                      <span>{cafe.timings}</span>
                    </div>
                  )}

                  {slug ? (
                    <div className="cafe-actions">
                      <Link to={`/${encodeURIComponent(slug)}`} className="cafe-cta-primary">
                        Order Now <ArrowRight size={15} />
                      </Link>
                      <Link
                        to={`/${encodeURIComponent(slug)}?table=1`}
                        className="cafe-cta-secondary"
                      >
                        <QrCode size={14} /> Table 1
                      </Link>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </main>
      )}
    </div>
  );
}