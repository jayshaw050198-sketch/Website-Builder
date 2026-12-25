import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
// import L from 'leaflet';
// import 'leaflet/dist/leaflet.css';

const API_BASE = 'https://website-builder-122.onrender.com';

export default function OrderTracking() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/orders/${orderId}`);
        setOrder(res.data);
      } catch (err) {
        setError('Could not load order tracking.');
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, 3000);
    return () => clearInterval(interval);
  }, [orderId]);

  useEffect(() => {
    const lat = order?.riderLocation?.lat;
    const lng = order?.riderLocation?.lng;
    if (lat == null || lng == null || !mapContainerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current).setView([lat, lng], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapRef.current);

      markerRef.current = L.circleMarker([lat, lng], {
        radius: 10,
        fillColor: '#C59B27',
        color: '#111111',
        weight: 2,
        opacity: 1,
        fillOpacity: 1
      })
        .addTo(mapRef.current)
        .bindPopup('Your Rider');
    } else {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng]);
    }
  }, [order?.riderLocation?.lat, order?.riderLocation?.lng]);

  if (error) {
    return <div style={{ padding: '32px', textAlign: 'center' }}>{error}</div>;
  }

  if (!order) {
    return <div style={{ padding: '32px', textAlign: 'center' }}>Loading live tracking…</div>;
  }

  const lat = order.riderLocation?.lat;
  const lng = order.riderLocation?.lng;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#FBF6E9',
        color: '#111111',
        padding: '20px',
        fontFamily: 'sans-serif'
      }}
    >
      <div style={{ maxWidth: '640px', margin: '0 auto' }}>
        <div
          style={{
            backgroundColor: '#111111',
            color: '#FBF6E9',
            borderRadius: '14px',
            padding: '18px 20px',
            marginBottom: '16px',
            border: '1px solid #C59B27'
          }}
        >
          <p style={{ color: '#C59B27', fontSize: '12px', fontWeight: 700, margin: 0 }}>
            ORDER #{order._id.slice(-4).toUpperCase()}
          </p>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: '24px', margin: '6px 0' }}>
            {order.status.replace(/_/g, ' ').toUpperCase()}
          </h1>
          <p style={{ fontSize: '13px', opacity: 0.85, margin: 0 }}>
            Delivering to: {order.address}
          </p>
        </div>

        {/* Customer Chat Messages */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
          {(order.messages || []).length === 0 ? (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                padding: '14px 16px',
                border: '1px solid #e5d8b0',
                fontSize: '14px'
              }}
            >
              Your order is received! Live GPS tracking will appear here as soon as the rider is dispatched.
            </div>
          ) : (
            order.messages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  border: msg.type === 'live_tracking' ? '1.5px solid #C59B27' : '1px solid #e5d8b0'
                }}
              >
                <p style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 600 }}>{msg.text}</p>
                {lat != null && lng != null && msg.type === 'live_tracking' && (
                  <a
                    href={`https://www.google.com/maps?q=${lat},${lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: '12px', color: '#9E7916', fontWeight: 700 }}
                  >
                    Open Live Rider Location in Google Maps →
                  </a>
                )}
              </div>
            ))
          )}
        </div>

        {/* Real-Time Map */}
        {lat != null && lng != null ? (
          <div
            ref={mapContainerRef}
            style={{
              height: '320px',
              width: '100%',
              borderRadius: '14px',
              border: '2px solid #C59B27',
              overflow: 'hidden'
            }}
          />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              padding: '28px',
              textAlign: 'center',
              border: '1px dashed #C59B27',
              fontSize: '14px'
            }}
          >
            Waiting for rider to open the GPS link…
          </div>
        )}
      </div>
    </div>
  );
}
