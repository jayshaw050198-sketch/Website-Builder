import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const API_URL = "https://website-builder-122.onrender.com";

const STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "preparing", label: "Preparing" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

export default function AdminOrders({ business, onBusinessUpdate, onLogout }) {
  const [activeTab, setActiveTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [riderPhoneInput, setRiderPhoneInput] = useState("");
  const [whatsappFallback, setWhatsappFallback] = useState(null);

  const [menuItems, setMenuItems] = useState(business?.menu || []);
  const [newDish, setNewDish] = useState({ name: "", price: "", image: "" });
  const [savingMenu, setSavingMenu] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setError("");
      const res = await axios.get(`${API_URL}/api/orders`, { withCredentials: true });
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const timer = setInterval(fetchOrders, 10000);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  useEffect(() => {
    if (business?.menu) setMenuItems(business.menu);
  }, [business]);

  const handleStatusChange = async (orderId, newStatus) => {
    setBusyId(orderId);
    try {
      const res = await axios.patch(
        `${API_URL}/api/orders/${orderId}/status`,
        { status: newStatus },
        { withCredentials: true }
      );
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
    } catch (err) {
      alert(err.response?.data?.error || "Could not update order status.");
    } finally {
      setBusyId(null);
    }
  };

  const openRiderModal = (order) => {
    const clean = String(order.riderPhone || business?.riderPhone || "")
      .replace(/\D/g, "")
      .slice(-10);
    setRiderPhoneInput(clean);
    setDispatchOrder(order);
  };

  const confirmDispatchRider = async (e) => {
    e.preventDefault();
    if (!dispatchOrder) return;

    const cleanRider = String(riderPhoneInput || "").replace(/\D/g, "").slice(-10);
    if (cleanRider.length !== 10) {
      alert("Please enter a valid 10-digit rider mobile number.");
      return;
    }

    const order = dispatchOrder;
    const origin = window.location.origin;
    const riderDashboardUrl = `${origin}/rider-dashboard`;
    const shortId = String(order._id || "").slice(-4).toUpperCase();
    const cleanCustomer = String(order.customerPhone || "").replace(/\D/g, "").slice(-10);
    const customerPart = cleanCustomer ? ` (+91${cleanCustomer})` : "";
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${order.address || ""}, Rourkela`
    )}`;
    const itemsList = (order.items || [])
      .map((i) => `- ${i.qty ?? i.quantity ?? 1}x ${i.name}`)
      .join("\n");

    const text = [
      `NEW DELIVERY - #${shortId}`,
      `Customer: ${order.customerName || "Customer"}${customerPart}`,
      `Address: ${order.address || "N/A"}`,
      `Customer Location: ${mapsUrl}`,
      `Items:\n${itemsList || "- See order"}`,
      `Collect: Rs. ${order.totalAmount ?? 0}`,
      "",
      "Open Rider Dashboard to share live GPS with the customer:",
      riderDashboardUrl,
    ].join("\n");

    const params = new URLSearchParams({ phone: `91${cleanRider}`, text });
    const whatsappUrl = `https://api.whatsapp.com/send?${params.toString()}`;

    const a = document.createElement("a");
    a.href = whatsappUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();

    setWhatsappFallback({ orderId: order._id, url: whatsappUrl, text });
    setDispatchOrder(null);
    setBusyId(order._id);

    try {
      const res = await axios.post(
        `${API_URL}/api/orders/${order._id}/dispatch-rider`,
        { origin, riderPhone: cleanRider },
        { withCredentials: true }
      );
      setOrders((prev) => prev.map((o) => (o._id === order._id ? res.data : o)));
    } catch (err) {
      alert(err.response?.data?.error || "WhatsApp opened, but failed to notify customer page.");
    } finally {
      setBusyId(null);
    }
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setNewDish((prev) => ({ ...prev, image: reader.result }));
    reader.readAsDataURL(file);
  };

  const saveMenuToDB = async (updatedMenu) => {
    setSavingMenu(true);
    try {
      const res = await axios.put(
        `${API_URL}/api/cafes/menu`,
        { menu: updatedMenu },
        { withCredentials: true }
      );
      setMenuItems(updatedMenu);
      if (onBusinessUpdate && res.data?.business) onBusinessUpdate(res.data.business);
      setNewDish({ name: "", price: "", image: "" });
    } catch (err) {
      alert(err.response?.data?.error || "Failed to save menu.");
    } finally {
      setSavingMenu(false);
    }
  };

  const handleAddDish = (e) => {
    e.preventDefault();
    if (!newDish.name.trim() || !newDish.price) return;
    saveMenuToDB([
      ...menuItems,
      { name: newDish.name.trim(), price: Number(newDish.price), image: newDish.image || "" },
    ]);
  };

  const handleDeleteDish = (idx) => saveMenuToDB(menuItems.filter((_, i) => i !== idx));

  const handleLogoutClick = async () => {
    try {
      await axios.post(`${API_URL}/api/auth/logout`, {}, { withCredentials: true });
    } catch {
      // ignore
    }
    if (onLogout) onLogout();
  };

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1 className="admin-title">{business?.name || "Cafe"} — Owner Admin</h1>
          <p className="admin-subtitle">Manage live orders, riders & menu</p>
        </div>
        <div className="admin-tabs">
          <button type="button" className="admin-tab" onClick={() => setActiveTab("orders")}>
            Orders ({orders.length})
          </button>
          <button type="button" className="admin-tab" onClick={() => setActiveTab("menu")}>
            Menu ({menuItems.length})
          </button>
          <button type="button" className="admin-logout" onClick={handleLogoutClick}>
            Logout
          </button>
        </div>
      </header>

      {activeTab === "orders" && (
        <main className="admin-container">
          {error && <div className="admin-error">{error}</div>}
          {loading ? (
            <p>Loading orders...</p>
          ) : orders.length === 0 ? (
            <p>No orders yet.</p>
          ) : (
            <div className="admin-grid">
              {orders.map((order) => {
                const shortId = String(order._id).slice(-4).toUpperCase();
                const trackUrl = `${window.location.origin}/track/${order._id}`;
                return (
                  <div key={order._id} className="order-card">
                    <div className="order-card-top">
                      <div>
                        <span className="order-id">#{shortId}</span>
                        <h3>{order.customerName || "Customer"}</h3>
                        <p>{order.customerPhone || "No phone"}</p>
                      </div>
                      <span className="order-status">{order.status}</span>
                    </div>

                    {order.address && <p className="order-address">Address: {order.address}</p>}
                    {order.riderPhone && <p className="order-rider">Assigned Rider: +91{order.riderPhone}</p>}

                    <ul className="order-items">
                      {(order.items || []).map((item, i) => (
                        <li key={i}>
                          {item.qty ?? item.quantity ?? 1}x {item.name}
                        </li>
                      ))}
                    </ul>

                    <div className="order-total">
                      <span>Total</span>
                      <strong>₹{order.totalAmount ?? 0}</strong>
                    </div>

                    <div className="order-controls">
                      <select
                        value={order.status || "new"}
                        disabled={busyId === order._id}
                        onChange={(e) => handleStatusChange(order._id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => openRiderModal(order)}
                      >
                        Send to Rider
                      </button>
                    </div>

                    {whatsappFallback?.orderId === order._id && (
                      <div className="whatsapp-fallback">
                        <a href={whatsappFallback.url} target="_blank" rel="noreferrer">
                          Retry WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(whatsappFallback.text)}
                        >
                          Copy Message
                        </button>
                      </div>
                    )}

                    <a className="order-track-link" href={trackUrl} target="_blank" rel="noreferrer">
                      Open Customer Tracking Page →
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {activeTab === "menu" && (
        <main className="admin-container">
          <form className="menu-form" onSubmit={handleAddDish}>
            <h3>Add New Dish</h3>
            <div className="menu-form-row">
              <input
                type="text"
                placeholder="Dish name"
                value={newDish.name}
                onChange={(e) => setNewDish((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <input
                type="number"
                placeholder="Price (₹)"
                value={newDish.price}
                onChange={(e) => setNewDish((p) => ({ ...p, price: e.target.value }))}
                required
              />
              <input type="file" accept="image/*" onChange={handleImagePick} />
              <button type="submit" disabled={savingMenu}>
                {savingMenu ? "Saving..." : "Add Dish"}
              </button>
            </div>
          </form>

          <div className="admin-grid">
            {menuItems.map((item, idx) => (
              <div key={idx} className="order-card">
                {item.image && <img src={item.image} alt={item.name} className="dish-img" />}
                <h3>{item.name}</h3>
                <p>₹{item.price}</p>
                <button type="button" disabled={savingMenu} onClick={() => handleDeleteDish(idx)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </main>
      )}

      {dispatchOrder && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={confirmDispatchRider}>
            <h3>Check & Confirm Rider Number</h3>
            <p>
              Order #{String(dispatchOrder._id).slice(-4).toUpperCase()} for{" "}
              <strong>{dispatchOrder.customerName}</strong>.
            </p>
            <label htmlFor="rider-phone-input">Rider WhatsApp Number (10 digits)</label>
            <div className="modal-phone-row">
              <span>+91</span>
              <input
                id="rider-phone-input"
                type="tel"
                maxLength={10}
                value={riderPhoneInput}
                onChange={(e) => setRiderPhoneInput(e.target.value.replace(/\D/g, ""))}
                placeholder="9876543210"
                required
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setDispatchOrder(null)}>
                Cancel
              </button>
              <button type="submit">Confirm & Send to WhatsApp</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}