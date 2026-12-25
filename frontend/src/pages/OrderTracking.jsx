import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const API_URL = "https://website-builder-122.onrender.com";

export default function OrderTracking() {
  const { orderId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/track/${orderId}`);
        setData(res.data);
      } catch {
        setError("Could not load tracking details.");
      }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [orderId]);

  if (error) {
    return <div style={{ padding: 24, color: "#fff", background: "#0b0b0c", minHeight: "100vh" }}>{error}</div>;
  }
  if (!data) {
    return <div style={{ padding: 24, color: "#fff", background: "#0b0b0c", minHeight: "100vh" }}>Loading live map...</div>;
  }

  const { order, cafeName } = data;
  const rider = order.riderLocation?.lat ? [order.riderLocation.lat, order.riderLocation.lng] : null;
  const customer = order.customerLocation?.lat ? [order.customerLocation.lat, order.customerLocation.lng] : null;
  const center = rider || customer || [22.2604, 84.8536];

  const isOutForDelivery = order.status === "out_for_delivery";
  const isDelivered = order.status === "delivered";

  return (
    <div style={{ minHeight: "100vh", background: "#0b0b0c", color: "#fff", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <h2 style={{ color: "#d4af37", margin: "0 0 8px" }}>{cafeName} — Live Order Tracking</h2>

      <div
        style={{
          padding: 14,
          borderRadius: 10,
          background: "#151518",
          border: `1px solid ${isDelivered ? "#22c55e" : isOutForDelivery ? "#d4af37" : "#333"}`,
          marginBottom: 14,
        }}
      >
        <p style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700 }}>
          {isDelivered
            ? "Order Delivered!"
            : isOutForDelivery
            ? "Your rider is on the way!"
            : `Order Status: ${order.status}`}
        </p>
        <p style={{ margin: 0, fontSize: 13, color: "#ccc" }}>
          {isOutForDelivery && !rider
            ? "Rider has been assigned and is heading out. Waiting for live GPS signal..."
            : isOutForDelivery && rider
            ? "Live GPS connected. Tracking your rider in real time."
            : `Delivering to: ${order.address || "Your address"}`}
        </p>
        {order.riderPhone && (
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "#d4af37" }}>
            Rider Contact: <a href={`tel:+91${order.riderPhone}`} style={{ color: "#d4af37" }}>+91{order.riderPhone}</a>
          </p>
        )}
      </div>

      <div style={{ height: "62vh", borderRadius: 12, overflow: "hidden", border: "1px solid #333" }}>
        <MapContainer center={center} zoom={14} style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {customer && (
            <Marker position={customer}>
              <Popup>Delivery Address: {order.address}</Popup>
            </Marker>
          )}
          {rider && (
            <Marker position={rider}>
              <Popup>Rider Live Location</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}