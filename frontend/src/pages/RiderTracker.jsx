import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Navigation, CheckCircle2, Phone, MapPin } from 'lucide-react';

const TRACK_API = 'https://website-builder-122.onrender.com/api/track';

export default function RiderTracker() {
  const { orderId } = useParams();
  const [info, setInfo] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('Requesting GPS permission...');
  const [delivered, setDelivered] = useState(false);

  useEffect(() => {
    axios.get(`${TRACK_API}/${orderId}`).then((res) => {
      setInfo(res.data);
      if (res.data.order?.status === 'delivered') setDelivered(true);
    });
  }, [orderId]);

  useEffect(() => {
    if (delivered || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setGpsStatus(`Live GPS Active (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
        await axios.post(`${TRACK_API}/${orderId}/location`, { lat: latitude, lng: longitude }).catch(() => {});
      },
      () => setGpsStatus('⚠️ Please enable Location / GPS on your phone'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [orderId, delivered]);

  const handleComplete = async () => {
    await axios.post(`${TRACK_API}/${orderId}/delivered`);
    setDelivered(true);
  };

  if (!info) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading Delivery...</div>;
  const { order, cafeName } = info;
  const mapsUrl = 'https://google.com' + encodeURIComponent(order.address + ', Rourkela');

  return (
    <div className="login-page">
      <div className="login-card" style={{ maxWidth: '420px' }}>
        <span className="login-kicker">{cafeName} • Rider Dispatch</span>
        <h1 className="login-title" style={{ marginTop: '4px' }}>Order #{order._id.slice(-4).toUpperCase()}</h1>

        <div style={{ marginTop: '14px', padding: '12px', borderRadius: '14px', background: delivered ? '#dcfce7' : '#fbf6e9', border: '1px solid #C59B27', fontSize: '13px', fontWeight: 700, color: delivered ? '#166534' : '#9E7916', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Navigation size={16} />
          {delivered ? '✅ Delivery Completed!' : gpsStatus}
        </div>

        <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px' }}>
          <p><strong>Customer:</strong> {order.customerName}</p>
          <p><strong>Collect Cash/UPI:</strong> <span style={{ color: '#9E7916', fontWeight: 700 }}>₹{order.totalAmount}</span></p>
          <p style={{ display: 'flex', gap: '6px' }}><MapPin size={16} color="#C59B27" style={{ flexShrink: 0 }} /> {order.address}</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '20px' }}>
          <a href={`tel:${order.customerPhone}`} className="btn-call" style={{ padding: '12px', borderRadius: '12px', background: '#111', color: '#fff', textAlign: 'center', textDecoration: 'none', fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <Phone size={15} /> Call Customer
          </a>
          <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-rider" style={{ padding: '12px', borderRadius: '12px', background: '#fbf6e9', border: '1px solid #C59B27', color: '#9E7916', textAlign: 'center', textDecoration: 'none', fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <MapPin size={15} /> Open Maps
          </a>
        </div>

        {!delivered && (
          <button
            onClick={handleComplete}
            className="login-submit-btn"
            style={{ width: '100%', marginTop: '14px', background: '#15803d', color: '#fff', border: 'none' }}
          >
            <CheckCircle2 size={18} /> Mark Order Delivered
          </button>
        )}
      </div>
    </div>
  );
}
