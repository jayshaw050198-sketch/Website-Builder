import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';

const API_BASE = 'https://website-builder-122.onrender.com';

export default function RiderTracker() {
  const { orderId } = useParams();
  const [coords, setCoords] = useState(null);
  const [lastSynced, setLastSynced] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orderId) return;
    if (!navigator.geolocation) {
      setError('GPS is not supported on this device/browser.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const payload = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading || 0
        };
        setCoords(payload);
        setError('');

        try {
          await axios.post(`${API_BASE}/api/track/${orderId}/location`, payload);
          setLastSynced(new Date().toLocaleTimeString());
        } catch (err) {
          console.error('GPS sync failed:', err);
        }
      },
      (err) => {
        setError(err.message || 'Location permission denied. Please allow GPS access.');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [orderId]);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#111111',
        color: '#FBF6E9',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        fontFamily: 'sans-serif'
      }}
    >
      <div
        style={{
          maxWidth: '400px',
          width: '100%',
          backgroundColor: '#1c1c1c',
          border: '1px solid #C59B27',
          borderRadius: '16px',
          padding: '28px'
        }}
      >
        <p style={{ color: '#C59B27', fontSize: '12px', fontWeight: 700, letterSpacing: '1px' }}>
          LIVE RIDER GPS
        </p>
        <h2 style={{ fontFamily: 'Playfair Display, serif', margin: '8px 0 16px' }}>
          Order #{orderId?.slice(-4).toUpperCase()}
        </h2>

        {error ? (
          <p style={{ color: '#f87171', fontSize: '14px' }}>{error}</p>
        ) : coords ? (
          <>
            <p style={{ color: '#4ade80', fontWeight: 700, marginBottom: '8px' }}>
              ● Sharing Live Location
            </p>
            <p style={{ fontSize: '14px', opacity: 0.9 }}>
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </p>
            {lastSynced && (
              <p style={{ fontSize: '12px', color: '#C59B27', marginTop: '8px' }}>
                Last synced to customer map: {lastSynced}
              </p>
            )}
            <p style={{ fontSize: '12px', opacity: 0.7, marginTop: '16px' }}>
              Keep this screen open while delivering so the customer sees your live pin.
            </p>
          </>
        ) : (
          <p style={{ opacity: 0.8 }}>Acquiring GPS signal…</p>
        )}

        <div style={{ marginTop: '18px' }}>
          <Link to="/rider-dashboard" style={{ color: '#C59B27', fontSize: '12px', fontWeight: 700 }}>
            Open All Active Deliveries →
          </Link>
        </div>
      </div>
    </div>
  );
}