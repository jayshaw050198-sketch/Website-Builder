import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { QRCodeCanvas } from "qrcode.react";
import {
  Gift,
  MapPin,
  Phone,
  Truck,
  RefreshCw,
  CheckCircle2,
  Clock,
  QrCode,
  Store,
} from "lucide-react";
import { compressImageFile, toSafeImageUrl } from "../utils/imageUpload";
import "./AdminOrders.css";

const API_URL = "https://website-builder-122.onrender.com";

const STATUS_FILTERS = [
  { value: "all", label: "All Orders" },
  { value: "new", label: "New" },
  { value: "preparing", label: "Preparing" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

export default function AdminOrders({ business, onBusinessUpdate, onLogout }) {
  const [authRequired, setAuthRequired] = useState(false);
  const [loginForm, setLoginForm] = useState({ username: "", pin: "" });
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState("orders");
  const [statusFilter, setStatusFilter] = useState("all");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [savedRiderPhone, setSavedRiderPhone] = useState(
    String(business?.riderPhone || "").replace(/\D/g, "").slice(-10)
  );
  const [savingRider, setSavingRider] = useState(false);

  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [riderPhoneInput, setRiderPhoneInput] = useState("");
  const [whatsappFallback, setWhatsappFallback] = useState(null);

  const [menuItems, setMenuItems] = useState(business?.menu || []);
  const [newDish, setNewDish] = useState({ name: "", price: "", image: "" });
  const [savingMenu, setSavingMenu] = useState(false);
  const [uploadingDishImage, setUploadingDishImage] = useState(false);

  const [detailsForm, setDetailsForm] = useState({
    name: business?.name || "",
    address: business?.address || "",
    timings: business?.timings || "",
    freeGiftThreshold: business?.freeGiftThreshold ?? "",
    freeGiftItem: business?.freeGiftItem || "",
    deliveryRule: business?.deliveryRule || "",
    coverImage: business?.coverImage || business?.image || "",
  });
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsStatus, setDetailsStatus] = useState("");
  const [detailsError, setDetailsError] = useState("");

  const [tableNumber, setTableNumber] = useState("1");
  const qrRef = useRef(null);

  const cafeSlug = String(business?.slug || "").trim();
  const cleanTable = String(tableNumber || "").trim();
  const baseUrl = window.location.origin;
  const qrUrl = cafeSlug
    ? cleanTable
      ? `${baseUrl}/${encodeURIComponent(cafeSlug)}?table=${encodeURIComponent(cleanTable)}`
      : `${baseUrl}/${encodeURIComponent(cafeSlug)}`
    : "";

  const fetchOrders = useCallback(async () => {
    try {
      setError("");
      const res = await axios.get(`${API_URL}/api/orders`, { withCredentials: true });
      setAuthRequired(false);
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (err.response?.status === 401) {
        setAuthRequired(true);
        setOrders([]);
      } else {
        setError(err.response?.data?.error || "Failed to load orders.");
      }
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
    if (!business) return;
    if (business.menu) setMenuItems(business.menu);
    if (business.riderPhone) {
      setSavedRiderPhone(String(business.riderPhone).replace(/\D/g, "").slice(-10));
    }
    setDetailsForm({
      name: business.name || "",
      address: business.address || "",
      timings: business.timings || "",
      freeGiftThreshold: business.freeGiftThreshold ?? "",
      freeGiftItem: business.freeGiftItem || "",
      deliveryRule: business.deliveryRule || "",
      coverImage: business.coverImage || business.image || "",
    });
  }, [business]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    setError("");
    try {
      const res = await axios.post(`${API_URL}/api/auth/login`, loginForm, {
        withCredentials: true,
      });
      if (onBusinessUpdate && res.data?.business) onBusinessUpdate(res.data.business);
      setAuthRequired(false);
      setLoading(true);
      await fetchOrders();
    } catch (err) {
      setError(err.response?.data?.error || "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSaveDefaultRider = async (e) => {
    e.preventDefault();
    const clean = String(savedRiderPhone || "").replace(/\D/g, "").slice(-10);
    if (clean.length !== 10) {
      alert("Please enter a valid 10-digit rider mobile number.");
      return;
    }
    setSavingRider(true);
    try {
      const res = await axios.put(
        `${API_URL}/api/cafes/rider`,
        { riderPhone: clean },
        { withCredentials: true }
      );
      setSavedRiderPhone(clean);
      if (onBusinessUpdate && res.data?.business) onBusinessUpdate(res.data.business);
    } catch (err) {
      alert(err.response?.data?.error || "Could not save default rider number.");
    } finally {
      setSavingRider(false);
    }
  };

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
    const clean = String(order.riderPhone || savedRiderPhone || "")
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
      `Location: ${mapsUrl}`,
      `Items:\n${itemsList || "- See order"}`,
      `Collect: Rs. ${order.totalAmount ?? 0}`,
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
        { riderPhone: cleanRider },
        { withCredentials: true }
      );
      setOrders((prev) => prev.map((o) => (o._id === order._id ? res.data : o)));
    } catch (err) {
      alert(err.response?.data?.error || "WhatsApp opened, but failed to update customer status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCoverImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setDetailsError("");
    setDetailsStatus("");
    try {
      const compressed = await compressImageFile(file, 1200, 0.78);
      setDetailsForm((prev) => ({ ...prev, coverImage: compressed }));
    } catch (err) {
      setDetailsError(err.message || "Could not process cover image.");
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (uploadingCover || savingDetails) return;
    setSavingDetails(true);
    setDetailsError("");
    setDetailsStatus("");

    try {
      const payload = {
        name: detailsForm.name.trim(),
        address: detailsForm.address.trim(),
        timings: detailsForm.timings.trim(),
        freeGiftThreshold:
          detailsForm.freeGiftThreshold === ""
            ? null
            : Number(detailsForm.freeGiftThreshold),
        freeGiftItem: detailsForm.freeGiftItem.trim(),
        deliveryRule: detailsForm.deliveryRule.trim(),
        coverImage: detailsForm.coverImage,
      };

      const res = await axios.put(`${API_URL}/api/cafes/details`, payload, {
        withCredentials: true,
      });

      const updated = res.data?.business || res.data;
      if (onBusinessUpdate && updated) onBusinessUpdate(updated);
      setDetailsStatus("Café details and cover image saved.");
    } catch (err) {
      setDetailsError(
        err.response?.data?.error ||
          `Failed to save (HTTP ${err.response?.status || "network error"}).`
      );
    } finally {
      setSavingDetails(false);
    }
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDishImage(true);
    try {
      const compressed = await compressImageFile(file, 900, 0.75);
      setNewDish((prev) => ({ ...prev, image: compressed }));
    } catch (err) {
      alert(err.message || "Could not process dish image.");
    } finally {
      setUploadingDishImage(false);
      e.target.value = "";
    }
  };

  const saveMenuToDB = async (updatedMenu) => {
    setSavingMenu(true);
    try {
      const res = await axios.put(
        `${API_URL}/api/cafes/menu`,
        { menu: updatedMenu },
        { withCredentials: true }
      );
      setMenuItems(res.data?.menu || updatedMenu);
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
    if (!newDish.name.trim() || !newDish.price || uploadingDishImage) return;
    saveMenuToDB([
      ...menuItems,
      {
        name: newDish.name.trim(),
        price: Number(newDish.price),
        image: newDish.image || "",
        available: true,
      },
    ]);
  };

  const handleDeleteDish = (idx) => saveMenuToDB(menuItems.filter((_, i) => i !== idx));

  const handleDownloadQR = () => {
    if (!qrUrl) return;
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `${cafeSlug}-table-${cleanTable || "general"}-qr.png`;
    link.click();
  };

  const handleLogoutClick = async () => {
    try {
      await axios.post(`${API_URL}/api/auth/logout`, {}, { withCredentials: true });
    } catch {
      // ignore
    }
    setAuthRequired(true);
    setOrders([]);
    if (onLogout) onLogout();
  };

  if (authRequired) {
    return (
      <div className="admin-page">
        <div className="admin-wrapper" style={{ maxWidth: 420 }}>
          <form className="order-card" onSubmit={handleLogin}>
            <div>
              <div className="admin-kicker">Owner Console</div>
              <h1 className="admin-title">Admin Sign In</h1>
            </div>
            {error && <div className="error-banner">{error}</div>}
            <input
              type="text"
              className="rider-input"
              style={{ width: "100%" }}
              placeholder="Owner username"
              value={loginForm.username}
              onChange={(e) => setLoginForm((p) => ({ ...p, username: e.target.value }))}
              required
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              className="rider-input"
              style={{ width: "100%" }}
              placeholder="Security PIN"
              value={loginForm.pin}
              onChange={(e) => setLoginForm((p) => ({ ...p, pin: e.target.value }))}
              required
            />
            <button type="submit" className="rider-save-btn" disabled={loggingIn}>
              {loggingIn ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => (o.status || "new") === statusFilter);

  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const activeDeliveries = orders.filter((o) => o.status === "out_for_delivery").length;
  const coverPreviewSrc = toSafeImageUrl(detailsForm.coverImage);

  return (
    <div className="admin-page">
      <div className="admin-wrapper">
        <header className="admin-header">
          <div>
            <div className="admin-kicker">{business?.name || "Cafe"} Kitchen Console</div>
            <h1 className="admin-title">Orders &amp; Rider Dispatch</h1>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`filter-tab ${activeTab === "orders" ? "active" : ""}`}
              onClick={() => setActiveTab("orders")}
            >
              Orders ({orders.length})
            </button>
            <button
              type="button"
              className={`filter-tab ${activeTab === "menu" ? "active" : ""}`}
              onClick={() => setActiveTab("menu")}
            >
              Menu ({menuItems.length})
            </button>
            <button
              type="button"
              className={`filter-tab ${activeTab === "details" ? "active" : ""}`}
              onClick={() => setActiveTab("details")}
            >
              Café Details
            </button>
            <button
              type="button"
              className={`filter-tab ${activeTab === "qr" ? "active" : ""}`}
              onClick={() => setActiveTab("qr")}
            >
              Table QR
            </button>
            <button type="button" className="sync-btn" onClick={fetchOrders}>
              <RefreshCw size={14} /> Sync
            </button>
            <button type="button" className="sync-btn" onClick={handleLogoutClick}>
              Logout
            </button>
          </div>
        </header>

        <form className="rider-setup-bar" onSubmit={handleSaveDefaultRider}>
          <div className="rider-setup-left">
            <Truck size={20} color="#C59B27" />
            <div>
              <div className="rider-setup-title">Default Delivery Rider</div>
              <div className="rider-setup-sub">
                Pre-filled when dispatching; you can still edit per order
              </div>
            </div>
          </div>
          <div className="rider-setup-right">
            <input
              type="tel"
              maxLength={10}
              className="rider-input"
              value={savedRiderPhone}
              onChange={(e) => setSavedRiderPhone(e.target.value.replace(/\D/g, ""))}
              placeholder="9876543210"
            />
            <button type="submit" className="rider-save-btn" disabled={savingRider}>
              {savingRider ? "Saving..." : "Save Rider"}
            </button>
          </div>
        </form>

        {error && <div className="error-banner">{error}</div>}

        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{orders.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Out for Delivery</div>
            <div className="kpi-value">{activeDeliveries}</div>
          </div>
          <div className="kpi-card gold-highlight">
            <div className="kpi-label">Direct Revenue</div>
            <div className="kpi-value">₹{totalRevenue}</div>
          </div>
        </section>

        {activeTab === "orders" ? (
          <>
            <div className="filter-bar">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={`filter-tab ${statusFilter === f.value ? "active" : ""}`}
                  onClick={() => setStatusFilter(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="empty-state">Loading orders...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="empty-state">No orders in this stage right now.</div>
            ) : (
              <div className="orders-grid">
                {filteredOrders.map((order) => {
                  const shortId = String(order._id || "").slice(-4).toUpperCase();
                  const status = order.status || "new";
                  const cleanCustomer = String(order.customerPhone || "")
                    .replace(/\D/g, "")
                    .slice(-10);

                  return (
                    <article key={order._id} className="order-card">
                      <div>
                        <div className="order-top">
                          <div>
                            <div className="order-meta">
                              #{shortId} • {status.replace(/_/g, " ").toUpperCase()}
                            </div>
                            <div className="order-customer">
                              {order.customerName || "Customer"}
                            </div>
                          </div>
                          <div className="order-total">₹{order.totalAmount ?? 0}</div>
                        </div>

                        <div className="order-items">
                          {(order.items || []).map((item, i) => (
                            <div key={i} className="order-item-row">
                              <span>
                                {item.qty ?? item.quantity ?? 1}x {item.name}
                              </span>
                              {item.price != null && <span>₹{item.price}</span>}
                            </div>
                          ))}
                          {order.freeGiftAdded && (
                            <div className="free-gift-line">
                              <Gift size={14} /> Free gift included
                            </div>
                          )}
                        </div>

                        {order.address && (
                          <div className="order-address">
                            <MapPin size={15} />
                            <div>
                              <div>{order.address}</div>
                              {order.riderPhone && (
                                <div style={{ marginTop: 4, fontWeight: 700 }}>
                                  Rider: +91{order.riderPhone}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="action-row">
                          {cleanCustomer ? (
                            <a href={`tel:+91${cleanCustomer}`} className="btn-call">
                              <Phone size={14} /> Call Customer
                            </a>
                          ) : (
                            <span className="btn-call" style={{ opacity: 0.5 }}>
                              <Phone size={14} /> No Phone
                            </span>
                          )}
                          <button
                            type="button"
                            className="btn-rider"
                            disabled={busyId === order._id}
                            onClick={() => openRiderModal(order)}
                          >
                            <Truck size={14} /> Send to Rider
                          </button>
                        </div>

                        <div className="status-row">
                          <button
                            type="button"
                            disabled={busyId === order._id}
                            className={`status-btn ${status === "preparing" ? "active-gold" : ""}`}
                            onClick={() => handleStatusChange(order._id, "preparing")}
                          >
                            <Clock size={12} /> Prep
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order._id}
                            className={`status-btn ${
                              status === "out_for_delivery" ? "active-gold" : ""
                            }`}
                            onClick={() => handleStatusChange(order._id, "out_for_delivery")}
                          >
                            <Truck size={12} /> Dispatched
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order._id}
                            className={`status-btn ${status === "delivered" ? "active-done" : ""}`}
                            onClick={() => handleStatusChange(order._id, "delivered")}
                          >
                            <CheckCircle2 size={12} /> Delivered
                          </button>
                        </div>

                        {whatsappFallback?.orderId === order._id && (
                          <div style={{ display: "flex", gap: 10, marginTop: 8, fontSize: 12 }}>
                            <a href={whatsappFallback.url} target="_blank" rel="noreferrer">
                              Retry WhatsApp
                            </a>
                            <button
                              type="button"
                              className="rider-save-btn"
                              onClick={() => navigator.clipboard?.writeText(whatsappFallback.text)}
                            >
                              Copy Text
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : activeTab === "menu" ? (
          <section className="order-card">
            <form
              onSubmit={handleAddDish}
              style={{ display: "flex", flexWrap: "wrap", gap: 10 }}
            >
              <input
                type="text"
                className="rider-input"
                placeholder="Dish name"
                value={newDish.name}
                onChange={(e) => setNewDish((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <input
                type="number"
                className="rider-input"
                placeholder="Price (₹)"
                value={newDish.price}
                onChange={(e) => setNewDish((p) => ({ ...p, price: e.target.value }))}
                required
              />
              <input type="file" accept="image/*" onChange={handleImagePick} />
              <button
                type="submit"
                className="rider-save-btn"
                disabled={savingMenu || uploadingDishImage}
              >
                {uploadingDishImage ? "Compressing..." : savingMenu ? "Saving..." : "Add Dish"}
              </button>
            </form>

            <div className="orders-grid" style={{ marginTop: 14 }}>
              {menuItems.map((item, idx) => (
                <div key={idx} className="order-card">
                  {item.image && (
                    <img
                      src={toSafeImageUrl(item.image)}
                      alt={item.name}
                      style={{
                        width: "100%",
                        height: 140,
                        objectFit: "cover",
                        borderRadius: 12,
                      }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div className="order-customer">{item.name}</div>
                  <div className="order-total">₹{item.price}</div>
                  <button
                    type="button"
                    className="status-btn"
                    disabled={savingMenu}
                    onClick={() => handleDeleteDish(idx)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : activeTab === "details" ? (
          <form onSubmit={handleSaveDetails} className="order-card">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Store size={18} color="#C59B27" />
              <div className="order-customer">Café Details &amp; Cover Image</div>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              <input
                type="text"
                className="rider-input"
                placeholder="Café Name"
                value={detailsForm.name}
                onChange={(e) => setDetailsForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <input
                type="text"
                className="rider-input"
                placeholder="Address (e.g. Civil Township, Rourkela)"
                value={detailsForm.address}
                onChange={(e) => setDetailsForm((p) => ({ ...p, address: e.target.value }))}
              />
              <input
                type="text"
                className="rider-input"
                placeholder="Timings (e.g. 9 AM - 11 PM)"
                value={detailsForm.timings}
                onChange={(e) => setDetailsForm((p) => ({ ...p, timings: e.target.value }))}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <input
                  type="number"
                  min="0"
                  className="rider-input"
                  placeholder="Free Gift Threshold (₹)"
                  value={detailsForm.freeGiftThreshold}
                  onChange={(e) =>
                    setDetailsForm((p) => ({ ...p, freeGiftThreshold: e.target.value }))
                  }
                />
                <input
                  type="text"
                  className="rider-input"
                  placeholder="Free Gift Item (e.g. Brownie)"
                  value={detailsForm.freeGiftItem}
                  onChange={(e) =>
                    setDetailsForm((p) => ({ ...p, freeGiftItem: e.target.value }))
                  }
                />
              </div>
              <input
                type="text"
                className="rider-input"
                placeholder="Delivery Rule"
                value={detailsForm.deliveryRule}
                onChange={(e) =>
                  setDetailsForm((p) => ({ ...p, deliveryRule: e.target.value }))
                }
              />
              <input type="file" accept="image/*" onChange={handleCoverImageChange} />
            </div>

            {coverPreviewSrc && (
              <img
                src={coverPreviewSrc}
                alt="Café cover preview"
                style={{
                  width: "100%",
                  maxHeight: 220,
                  objectFit: "cover",
                  borderRadius: 12,
                }}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            )}

            {detailsError && <div className="error-banner">{detailsError}</div>}
            {detailsStatus && (
              <div style={{ color: "#15803d", fontSize: 13, fontWeight: 600 }}>
                {detailsStatus}
              </div>
            )}

            <button
              type="submit"
              className="rider-save-btn"
              disabled={uploadingCover || savingDetails}
            >
              {uploadingCover
                ? "Compressing cover..."
                : savingDetails
                ? "Saving..."
                : "Save Café Details"}
            </button>
          </form>
        ) : (
          <section className="order-card" ref={qrRef}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <QrCode size={18} color="#C59B27" />
              <div className="order-customer">Table QR Code Generator</div>
            </div>

            {!qrUrl ? (
              <div className="error-banner">
                Slug missing on business profile. Save the cafe slug before generating QR codes.
              </div>
            ) : (
              <>
                <div className="rider-setup-sub">
                  Print and place this QR on each table. Customers open your AI chat directly for{" "}
                  <strong>{business?.name || cafeSlug}</strong>.
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                  <input
                    type="text"
                    className="rider-input"
                    placeholder="Table no. (e.g. 1, 2, Counter)"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                  />
                  <button type="button" className="rider-save-btn" onClick={handleDownloadQR}>
                    Download PNG
                  </button>
                </div>

                <div
                  style={{
                    padding: 12,
                    background: "#fff",
                    borderRadius: 12,
                    width: "fit-content",
                  }}
                >
                  <QRCodeCanvas value={qrUrl} size={220} includeMargin={true} />
                </div>

                <div style={{ fontSize: 12, wordBreak: "break-all", opacity: 0.85 }}>{qrUrl}</div>
              </>
            )}
          </section>
        )}
      </div>

      {dispatchOrder && (
        <div
          onClick={() => setDispatchOrder(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17, 17, 17, 0.65)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 1000,
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={confirmDispatchRider}
            className="rider-setup-bar"
            style={{
              maxWidth: 420,
              width: "100%",
              flexDirection: "column",
              alignItems: "stretch",
            }}
          >
            <div>
              <div className="admin-kicker">Confirm Rider Number</div>
              <div className="rider-setup-title" style={{ marginTop: 4 }}>
                Order #{String(dispatchOrder._id || "").slice(-4).toUpperCase()} —{" "}
                {dispatchOrder.customerName || "Customer"}
              </div>
              <div className="rider-setup-sub">
                Send the customer&apos;s location on WhatsApp and mark the order out for delivery.
              </div>
            </div>

            <div className="rider-setup-right" style={{ justifyContent: "flex-start" }}>
              <span className="rider-save-btn">+91</span>
              <input
                type="tel"
                maxLength={10}
                className="rider-input"
                style={{ flex: 1 }}
                value={riderPhoneInput}
                onChange={(e) => setRiderPhoneInput(e.target.value.replace(/\D/g, ""))}
                placeholder="9876543210"
                required
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="filter-tab"
                onClick={() => setDispatchOrder(null)}
              >
                Cancel
              </button>
              <button type="submit" className="rider-save-btn">
                Confirm &amp; Send
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}