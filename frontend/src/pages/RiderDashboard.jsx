import { useState, useEffect, useRef } from "react";
import axios from "axios";

const API_URL = "https://website-builder-122.onrender.com";

export default function RiderDashboard() {
  const [orders, setOrders] = useState([]);
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [gpsStatus, setGpsStatus] = useState("GPS Off");
  const [coords, setCoords] = useState(null);
  const watchIdRef = useRef(null);

  const loadActiveOrders = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/orders`, {
        withCredentials: true,
      });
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
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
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
          await axios.post(`${API_URL}/api/track/${orderId}/location`, {
            lat,
            lng,
          });
        } catch (err) {
          console.error("Failed to send GPS:", err);
        }
      },
      (err) => {
        setGpsStatus(`Location error: ${err.message}`);
      },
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
    <div style={{ minHeight: "100vh", background: "#0b0b0c", color: "#fff", padding: 20 }}>
      <h1 style={{ color: "#d4af37", margin: "0 0 6px" }}>Rider Dashboard</h1>
      <p style={{ color: gpsStatus.includes("Active") ? "#22c55e" : "#aaa", margin: "0 0 18px" }}>
        Status: <strong>{gpsStatus}</strong>
        {coords && ` (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`}
      </p>

      {orders.length === 0 ? (
        <p style={{ color: "#888" }}>No active deliveries right now.</p>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {orders.map((order) => {
            const isTracking = activeOrderId === order._id;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${order.address || ""}, Rourkela`
            )}`;

            return (
              <div
                key={order._id}
                style={{
                  background: "#151518",
                  border: `1px solid ${isTracking ? "#22c55e" : "#27272a"}`,
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>#{String(order._id).slice(-4).toUpperCase()} — {order.customerName}</strong>
                  <span style={{ color: "#d4af37" }}>₹{order.totalAmount}</span>
                </div>
                <p style={{ color: "#ccc", margin: "6px 0" }}>{order.address}</p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  {!isTracking ? (
                    <button
                      onClick={() => startTracking(order._id)}
                      style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#d4af37", color: "#111", fontWeight: 700 }}
                    >
                      Start Live GPS
                    </button>
                  ) : (
                    <button
                      onClick={stopTracking}
                      style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#f59e0b", color: "#111", fontWeight: 700 }}
                    >
                      Pause GPS
                    </button>
                  )}

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ padding: "8px 14px", borderRadius: 8, background: "#27272a", color: "#fff", textDecoration: "none" }}
                  >
                    Navigate (Maps)
                  </a>

                  <button
                    onClick={() => markDelivered(order._id)}
                    style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#22c55e", color: "#111", fontWeight: 700 }}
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