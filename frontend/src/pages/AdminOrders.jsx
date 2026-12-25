import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const API_URL = "https://website-builder-122.onrender.com";

const STATUS_OPTIONS = [
  { value: "new", label: "New", color: "#3b82f6" },
  { value: "preparing", label: "Preparing", color: "#f59e0b" },
  { value: "out_for_delivery", label: "Out for Delivery", color: "#a855f7" },
  { value: "delivered", label: "Delivered", color: "#22c55e" },
];

export default function AdminOrders({ business, onBusinessUpdate, onLogout }) {
  const [activeTab, setActiveTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  // Rider confirmation modal state
  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [riderPhoneInput, setRiderPhoneInput] = useState("");
  const [whatsappFallback, setWhatsappFallback] = useState(null);

  // Menu state
  const [menuItems, setMenuItems] = useState(business?.menu || []);
  const [newDish, setNewDish] = useState({ name: "", price: "", image: "" });
  const [savingMenu, setSavingMenu] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setError("");
      const res = await axios.get(`${API_URL}/api/orders`, {
        withCredentials: true,
      });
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
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? res.data : o))
      );
    } catch (err) {
      alert(err.response?.data?.error || "Could not update order status.");
    } finally {
      setBusyId(null);
    }
  };

  // Step 1: Open modal so admin can check or update rider number
  const openRiderModal = (order) => {
    const existing =
      order.riderPhone || business?.riderPhone || "";
    const clean = String(existing).replace(/\D/g, "").slice(-10);
    setRiderPhoneInput(clean);
    setDispatchOrder(order);
  };

  // Step 2: Confirm rider number -> save to DB, notify customer page, send WhatsApp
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

    const cleanCustomer = String(order.customerPhone || "")
      .replace(/\D/g, "")
      .slice(-10);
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

    const params = new URLSearchParams({
      phone: `91${cleanRider}`,
      text,
    });
    const whatsappUrl = `https://api.whatsapp.com/send?${params.toString()}`;

    // Open WhatsApp immediately on click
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
      setOrders((prev) =>
        prev.map((o) => (o._id === order._id ? res.data : o))
      );
    } catch (err) {
      alert(
        err.response?.data?.error ||
          "WhatsApp opened, but failed to notify customer page."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewDish((prev) => ({ ...prev, image: reader.result }));
    };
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
      if (onBusinessUpdate && res.data?.business) {
        onBusinessUpdate(res.data.business);
      }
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
      {
        name: newDish.name.trim(),
        price: Number(newDish.price),
        image: newDish.image || "",
      },
    ]);
  };

  const handleDeleteDish = (idx) => {
    saveMenuToDB(menuItems.filter((_, i) => i !== idx));
  };

  const handleLogoutClick = async () => {
    try {
      await axios.post(`${API_URL}/api/auth/logout`, {}, { withCredentials: true });
    } catch {
      // ignore
    }
    if (onLogout) onLogout();
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>{business?.name || "Cafe"} — Owner Admin</h1>
          <p style={styles.subtitle}>Manage live orders, riders & menu</p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => setActiveTab("orders")}
            style={{
              ...styles.tabBtn,
              ...(activeTab === "orders" ? styles.tabActive : {}),
            }}
          >
            Orders ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab("menu")}
            style={{
              ...styles.tabBtn,
              ...(activeTab === "menu" ? styles.tabActive : {}),
            }}
          >
            Menu ({menuItems.length})
          </button>
          <button onClick={handleLogoutClick} style={styles.logoutBtn}>
            Logout
          </button>
        </div>
      </header>

      {activeTab === "orders" && (
        <main style={styles.container}>
          {error && <div style={styles.errorBox}>{error}</div>}
          {loading ? (
            <p style={{ color: "#aaa" }}>Loading orders...</p>
          ) : orders.length === 0 ? (
            <p style={{ color: "#aaa" }}>No orders yet.</p>
          ) : (
            <div style={styles.grid}>
              {orders.map((order) => {
                const shortId = String(order._id).slice(-4).toUpperCase();
                const statusInfo =
                  STATUS_OPTIONS.find((s) => s.value === order.status) ||
                  STATUS_OPTIONS[0];
                const trackUrl = `${window.location.origin}/track/${order._id}`;

                return (
                  <div key={order._id} style={styles.card}>
                    <div style={styles.cardTop}>
                      <div>
                        <span style={styles.orderId}>#{shortId}</span>
                        <h3 style={styles.customerName}>
                          {order.customerName || "Customer"}
                        </h3>
                        <p style={styles.meta}>
                          {order.customerPhone || "No phone"}
                        </p>
                      </div>
                      <span
                        style={{
                          ...styles.badge,
                          backgroundColor: statusInfo.color,
                        }}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    {order.address && (
                      <p style={styles.address}>Address: {order.address}</p>
                    )}

                    {order.riderPhone && (
                      <p style={{ fontSize: "12px", color: "#d4af37", margin: 0 }}>
                        Assigned Rider: +91{order.riderPhone}
                      </p>
                    )}

                    <ul style={styles.itemList}>
                      {(order.items || []).map((item, i) => (
                        <li key={i}>
                          {item.qty ?? item.quantity ?? 1}x {item.name}
                        </li>
                      ))}
                    </ul>

                    <div style={styles.totalRow}>
                      <span>Total</span>
                      <strong style={{ color: "#d4af37" }}>
                        ₹{order.totalAmount ?? 0}
                      </strong>
                    </div>

                    <div style={styles.controls}>
                      <select
                        value={order.status || "new"}
                        disabled={busyId === order._id}
                        onChange={(e) =>
                          handleStatusChange(order._id, e.target.value)
                        }
                        style={styles.select}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => openRiderModal(order)}
                        disabled={busyId === order._id}
                        style={styles.riderBtn}
                      >
                        Send to Rider
                      </button>
                    </div>

                    {whatsappFallback?.orderId === order._id && (
                      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <a
                          href={whatsappFallback.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#22c55e", fontSize: "12px", fontWeight: 700 }}
                        >
                          Retry WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            navigator.clipboard?.writeText(whatsappFallback.text)
                          }
                          style={styles.copyBtn}
                        >
                          Copy Message
                        </button>
                      </div>
                    )}

                    <a
                      href={trackUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={styles.trackLink}
                    >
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
        <main style={styles.container}>
          <form onSubmit={handleAddDish} style={styles.menuForm}>
            <h3 style={{ margin: "0 0 12px 0", color: "#d4af37" }}>
              Add New Dish
            </h3>
            <div style={styles.formRow}>
              <input
                type="text"
                placeholder="Dish name"
                value={newDish.name}
                onChange={(e) =>
                  setNewDish((p) => ({ ...p, name: e.target.value }))
                }
                required
                style={styles.input}
              />
              <input
                type="number"
                placeholder="Price (₹)"
                value={newDish.price}
                onChange={(e) =>
                  setNewDish((p) => ({ ...p, price: e.target.value }))
                }
                required
                style={styles.input}
              />
              <input
                type="file"
                accept="image/*"
                onChange={handleImagePick}
                style={{ color: "#ccc" }}
              />
              <button type="submit" disabled={savingMenu} style={styles.riderBtn}>
                {savingMenu ? "Saving..." : "Add Dish"}
              </button>
            </div>
          </form>

          <div style={styles.grid}>
            {menuItems.map((item, idx) => (
              <div key={idx} style={styles.card}>
                {item.image && (
                  <img src={item.image} alt={item.name} style={styles.dishImg} />
                )}
                <h3 style={{ margin: "8px 0 4px" }}>{item.name}</h3>
                <p style={{ color: "#d4af37", fontWeight: 700, margin: 0 }}>
                  ₹{item.price}
                </p>
                <button
                  onClick={() => handleDeleteDish(idx)}
                  disabled={savingMenu}
                  style={styles.deleteBtn}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* Rider Number Verification Modal */}
      {dispatchOrder && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={confirmDispatchRider} style={styles.modalCard}>
            <h3 style={{ margin: 0, color: "#d4af37" }}>
              Check & Confirm Rider Number
            </h3>
            <p style={{ margin: "6px 0 12px", fontSize: "13px", color: "#ccc" }}>
              Order #{String(dispatchOrder._id).slice(-4).toUpperCase()} for{" "}
              <strong>{dispatchOrder.customerName}</strong>. Confirm or update
              the rider's WhatsApp number before dispatching.
            </p>

            <label style={{ fontSize: "12px", color: "#aaa" }}>
              Rider WhatsApp Number (10 digits)
            </label>
            <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
              <span style={styles.prefixBox}>+91</span>
              <input
                type="tel"
                maxLength={10}
                value={riderPhoneInput}
                onChange={(e) =>
                  setRiderPhoneInput(e.target.value.replace(/\D/g, ""))
                }
                placeholder="9876543210"
                required
                style={{ ...styles.input, flex: 1 }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "16px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setDispatchOrder(null)}
                style={styles.tabBtn}
              >
                Cancel
              </button>
              <button type="submit" style={styles.riderBtn}>
                Confirm & Send to WhatsApp
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#0b0b0c",
    color: "#f5f5f5",
    fontFamily: "system-ui, -apple-system, sans-serif",
    paddingBottom: "80px",
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "20px 24px",
    borderBottom: "1px solid #222",
    backgroundColor: "#111113",
  },
  title: { margin: 0, fontSize: "20px", color: "#d4af37" },
  subtitle: { margin: "4px 0 0", fontSize: "13px", color: "#888" },
  tabBtn: {
    padding: "8px 14px",
    borderRadius: "8px",
    border: "1px solid #333",
    backgroundColor: "#1a1a1d",
    color: "#ddd",
    cursor: "pointer",
    fontWeight: 600,
  },
  tabActive: { borderColor: "#d4af37", color: "#d4af37" },
  logoutBtn: {
    padding: "8px 14px",
    borderRadius: "8px",
    border: "1px solid #ef4444",
    backgroundColor: "transparent",
    color: "#ef4444",
    cursor: "pointer",
    fontWeight: 600,
  },
  container: { maxWidth: "1100px", margin: "0 auto", padding: "24px" },
  errorBox: {
    padding: "12px",
    borderRadius: "8px",
    backgroundColor: "#3b1212",
    color: "#fca5a5",
    marginBottom: "16px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
    gap: "16px",
  },
  card: {
    backgroundColor: "#151518",
    border: "1px solid #27272a",
    borderRadius: "12px",
    padding: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  orderId: { fontSize: "12px", color: "#d4af37", fontWeight: 700 },
  customerName: { margin: "2px 0", fontSize: "16px" },
  meta: { margin: 0, fontSize: "13px", color: "#a1a1aa" },
  badge: {
    fontSize: "11px",
    fontWeight: 700,
    padding: "4px 8px",
    borderRadius: "999px",
    color: "#fff",
  },
  address: { fontSize: "13px", color: "#d4d4d8", margin: 0 },
  itemList: { margin: 0, paddingLeft: "18px", fontSize: "13px", color: "#e4e4e7" },
  totalRow: {
    display: "flex",
    justifyContent: "space-between",
    borderTop: "1px solid #27272a",
    paddingTop: "8px",
    fontSize: "15px",
  },
  controls: { display: "flex", gap: "8px" },
  select: {
    flex: 1,
    padding: "8px",
    borderRadius: "8px",
    backgroundColor: "#09090b",
    color: "#fff",
    border: "1px solid #3f3f46",
  },
  riderBtn: {
    padding: "8px 14px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#d4af37",
    color: "#111",
    fontWeight: 700,
    cursor: "pointer",
  },
  copyBtn: {
    fontSize: "12px",
    padding: "3px 8px",
    borderRadius: "6px",
    border: "1px solid #444",
    backgroundColor: "#111",
    color: "#fff",
    cursor: "pointer",
  },
  trackLink: { fontSize: "12px", color: "#d4af37", textDecoration: "none" },
  menuForm: {
    backgroundColor: "#151518",
    border: "1px solid #27272a",
    borderRadius: "12px",
    padding: "16px",
    marginBottom: "20px",
  },
  formRow: { display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" },
  input: {
    padding: "8px 12px",
    borderRadius: "8px",
    border: "1px solid #3f3f46",
    backgroundColor: "#09090b",
    color: "#fff",
    minWidth: "160px",
  },
  dishImg: { width: "100%", height: "150px", objectFit: "cover", borderRadius: "8px" },
  deleteBtn: {
    marginTop: "8px",
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #ef4444",
    backgroundColor: "transparent",
    color: "#ef4444",
    cursor: "pointer",
    fontSize: "12px",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.75)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
    zIndex: 1000,
  },
  modalCard: {
    width: "100%",
    maxWidth: "420px",
    backgroundColor: "#151518",
    border: "1px solid #d4af37",
    borderRadius: "12px",
    padding: "20px",
  },
  prefixBox: {
    display: "inline-flex",
    alignItems: "center",
    padding: "0 10px",
    borderRadius: "8px",
    border: "1px solid #3f3f46",
    backgroundColor: "#222",
    color: "#d4af37",
    fontWeight: 700,
    fontSize: "13px",
  },
};