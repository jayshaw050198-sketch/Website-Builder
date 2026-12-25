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

  if (error) return <div style={{ padding: 24, color: "#fff" }}>{error}</div>;
  if (!data) return <div style={{ padding: 24, color: "#fff" }}>Loading live map...</div>;

  const { order, cafeName } = data;
  const rider = order.riderLocation?.lat ? [order.riderLocation.lat, order.riderLocation.lng] : null;
  const customer = order.customerLocation?.lat ? [order.customerLocation.lat, order.customerLocation.lng] : null;

  // Center on rider if live, else customer destination, else Rourkela
  const center = rider || customer || [22.2604, 84.8536];

  return (
    <div style={{ minHeight: "100vh", background: "#0b0b0c", color: "#fff", padding: 16 }}>
      <h2 style={{ color: "#d4af37", margin: "0 0 6px" }}>{cafeName} — Live Tracking</h2>
      <p style={{ margin: "0 0 12px", color: "#ccc" }}>
        Status: <strong>{order.status}</strong>{" "}
        {!rider && "(Waiting for rider to turn on live GPS...)"}
      </p>

      <div style={{ height: "65vh", borderRadius: 12, overflow: "hidden", border: "1px solid #333" }}>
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