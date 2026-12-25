import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const API_URL = "https://website-builder-122.onrender.com";

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (Array.isArray(center) && center.length === 2) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

export default function OrderTracking() {
  const { orderId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/track/${orderId}`);
        if (!active) return;
        setError("");
        setData(res.data);
      } catch (err) {
        if (!active) return;
        const status = err.response?.status;
        if (status === 404) {
          setError(`Order not found (${orderId}). Verify the order ID or place a new order.`);
        } else if (status === 400) {
          setError("Invalid order ID format.");
        } else {
          setError("Could not load tracking details.");
        }
      }
    };

    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [orderId]);

  if (error) return <div className="tracking-page tracking-error">{error}</div>;
  if (!data?.order) return <div className="tracking-page tracking-loading">Loading live map...</div>;

  const { order, cafeName } = data;
  const rider =
    typeof order.riderLocation?.lat === "number" && typeof order.riderLocation?.lng === "number"
      ? [order.riderLocation.lat, order.riderLocation.lng]
      : null;
  const customer =
    typeof order.customerLocation?.lat === "number" && typeof order.customerLocation?.lng === "number"
      ? [order.customerLocation.lat, order.customerLocation.lng]
      : null;
  const center = rider || customer || [22.2604, 84.8536];

  const isOutForDelivery = order.status === "out_for_delivery";
  const isDelivered = order.status === "delivered";

  return (
    <div className="tracking-page">
      <h2 className="tracking-title">{cafeName || "Café"} — Live Order Tracking</h2>

      <div className={`tracking-banner ${isDelivered ? "delivered" : isOutForDelivery ? "active" : ""}`}>
        <p className="tracking-heading">
          {isDelivered
            ? "Order Delivered!"
            : isOutForDelivery
            ? "Your rider is on the way!"
            : `Order Status: ${order.status}`}
        </p>
        <p className="tracking-subtext">
          {isOutForDelivery && !rider
            ? "Rider has been assigned and is heading out. Waiting for live GPS signal..."
            : isOutForDelivery && rider
            ? "Live GPS connected. Tracking your rider in real time."
            : `Delivering to: ${order.address || "Your address"}`}
        </p>
        {order.riderPhone && (
          <p className="tracking-phone">
            Rider Contact: <a href={`tel:+91${order.riderPhone}`}>+91{order.riderPhone}</a>
          </p>
        )}
      </div>

      <div className="tracking-map-wrap">
        <MapContainer center={center} zoom={14} className="tracking-map">
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <RecenterMap center={center} />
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