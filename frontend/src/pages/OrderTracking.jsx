import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle2, Clock, Truck, PackageCheck, Phone, MapPin, ArrowLeft } from 'lucide-react';

const TRACK_API = 'https://website-builder-122.onrender.com/api/track';

const STEPS = [
  { key: 'new', label: 'Order Received by Kitchen', icon: Clock },
  { key: 'preparing', label: 'Chef is Preparing Your Food', icon: PackageCheck },
  { key: 'out_for_delivery', label: 'Rider On The Way (Live GPS)', icon: Truck },
  { key: 'delivered', label: 'Delivered Enjoy!', icon: CheckCircle2 }
];

export default function OrderTracking() {
  const { orderId } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    const load = () => {
      axios.get(`${TRACK_API}/${orderId}`).then((res) => setData(res.data)).catch(() => {});
    };
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [orderId]);

  if (!data) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading Live Tracker...</div>;

  const { order, cafeName, cafePhone, riderPhone } = data;
  const currentIdx = STEPS.findIndex((s) => s.key === order.status);
  const hasGps = order.riderLocation?.lat && order.riderLocation?.lng;

  return (
    <div className="login-page">
      <div className="login-card" style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to={`/${order.cafeSlug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#111', textDecoration: 'none', fontSize: '12px', fontWeight: 700 }}>
            <ArrowLeft size={15} /> Back to {cafeName}
          </Link>
          <span className="login-kicker">#{order._id.slice(-4).toUpperCase()}</span>
        </div>

        <h1 className="login-title" style={{ marginTop: '10px' }}>Live Order Tracking</h1>
        <p className="login-sub">Updates automatically every 5 seconds.</p>

        {/* Step-by-Step Progress */}
        <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const done = idx <= currentIdx;
            return (
              <div
                key={step.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  backgroundColor: done ? '#fbf6e9' : '#faf8f5',
                  border: done ? '1.5px solid #C59B27' : '1px solid rgba(17,17,17,0.08)',
                  opacity: done ? 1 : 0.55
                }}
              >
                <Icon size={20} color={done ? '#9E7916' : '#777'} />
                <span style={{ fontWeight: done ? 700 : 500, fontSize: '13.5px' }}>{step.label}</span>
              </div>
            );
          })}
        </div>

        {/* Live Map Embed When Rider Shares GPS */}
        {hasGps && order.status !== 'delivered' && (
          <div style={{ marginTop: '18px', borderRadius: '16px', overflow: 'hidden', border: '1.5px solid #C59B27' }}>
            <iframe
              title="Live Rider Map"
              width="100%"
              height="210"
              style={{ border: 0, display: 'block' }}
              loading="lazy"
              src={`https://google.com{order.riderLocation.lat},${order.riderLocation.lng}&z=16&output=embed`}
            />
            <div style={{ padding: '10px 14px', background: '#111', color: '#e5c158', fontSize: '12px', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🛵 Rider Live Location</span>
              <a
                href={`https://google.com{order.riderLocation.lat},${order.riderLocation.lng}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#fff', textDecoration: 'underline' }}
              >
                Open Full Map →
              </a>
            </div>
          </div>
        )}

        {/* Call Rider / Café Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: riderPhone ? '1fr 1fr' : '1fr', gap: '10px', marginTop: '18px' }}>
          {riderPhone && (
            <a href={`tel:${riderPhone}`} className="login-submit-btn" style={{ textDecoration: 'none', marginTop: 0 }}>
              <Phone size={15} /> Call Rider
            </a>
          )}
          {cafePhone && (
            <a href={`tel:${cafePhone}`} className="sync-btn" style={{ justifyContent: 'center', textDecoration: 'none', padding: '13px' }}>
              <Phone size={15} /> Call Kitchen
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
