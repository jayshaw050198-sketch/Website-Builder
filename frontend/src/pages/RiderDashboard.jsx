import { useState, useEffect, useRef } from "react";
import axios from "axios";
import "./RiderDashboard.css";

const API_URL = "https://website-builder-122.onrender.com";

export default function RiderDashboard() {
  const [orders, setOrders] = useState([]);
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [gpsStatus, setGpsStatus] = useState("GPS Off");
  const [coords, setCoords] = useState(null);
  const watchIdRef = useRef(null);

  const loadActiveOrders = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/orders/rider-queue`);
      const list = Array.isArray(res.data) ? res.data : [];
      setOrders(list.filter((o) => o.status === "out_for_delivery"));
    } catch (err) {
      console.error("Failed to load rider orders:", err);
    }
  };

  useEffect(() => {
    loadActiveOrders();
    const timer = setInterval(loadActiveOrders, 10000);
    return () => {
      clearInterval(timer);
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  const stopTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setActiveOrderId(null);
    setGpsStatus("GPS Off");
  };

  const startTracking = (orderId) => {
    if (!navigator.geolocation) {
      setGpsStatus("GPS not supported on this browser");
      return;
    }

    stopTracking();
    setActiveOrderId(orderId);
    setGpsStatus("Requesting location permission...");

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setGpsStatus("Live GPS Sharing Active");
        try {
          await axios.post(`${API_URL}/api/track/${orderId}/location`, { lat, lng });
        } catch (err) {
          console.error("Failed to send GPS:", err);
        }
      },
      (err) => setGpsStatus(`Location error: ${err.message}`),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const markDelivered = async (orderId) => {
    try {
      await axios.patch(
        `${API_URL}/api/orders/${orderId}/status`,
        { status: "delivered" },
        { withCredentials: true }
      );
      if (activeOrderId === orderId) stopTracking();
      loadActiveOrders();
    } catch {
      alert("Could not mark order as delivered.");
    }
  };

  return (
    <div className="rider-page">
      <header className="rider-header">
        <div>
          <h1 className="rider-title">Rider Dashboard</h1>
          <p className="rider-subtitle">Active deliveries in Rourkela</p>
        </div>
        <div className={`rider-gps-pill ${gpsStatus.includes("Active") ? "active" : ""}`}>
          {gpsStatus}
        </div>
      </header>

      {coords && (
        <div className="rider-coords">
          Last GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
        </div>
      )}

      {orders.length === 0 ? (
        <p className="rider-empty">No active deliveries right now.</p>
      ) : (
        <div className="rider-list">
          {orders.map((order) => {
            const isTracking = activeOrderId === order._id;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${order.address || ""}, Rourkela`
            )}`;

            return (
              <div key={order._id} className={`rider-card ${isTracking ? "tracking" : ""}`}>
                <div className="rider-card-top">
                  <div>
                    <span className="rider-order-id">#{String(order._id).slice(-4).toUpperCase()}</span>
                    <h3 className="rider-customer">{order.customerName}</h3>
                  </div>
                  <span className="rider-amount">₹{order.totalAmount}</span>
                </div>

                <p className="rider-address">{order.address}</p>

                <div className="rider-actions">
                  {!isTracking ? (
                    <button
                      type="button"
                      className="rider-btn rider-btn-start"
                      onClick={() => startTracking(order._id)}
                    >
                      Start Live GPS
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="rider-btn rider-btn-pause"
                      onClick={stopTracking}
                    >
                      Pause GPS
                    </button>
                  )}

                  <a
                    className="rider-btn rider-btn-maps"
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Navigate (Maps)
                  </a>

                  <button
                    type="button"
                    className="rider-btn rider-btn-deliver"
                    onClick={() => markDelivered(order._id)}
                  >
                    Mark Delivered
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}