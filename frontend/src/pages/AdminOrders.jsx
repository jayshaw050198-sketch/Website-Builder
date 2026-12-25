import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Phone,
  MapPin,
  Gift,
  RefreshCw,
  CheckCircle2,
  Truck,
  Clock,
  UserCheck,
  LogOut,
  Plus,
  Trash2,
  ImagePlus
} from 'lucide-react';
import './AdminOrders.css';

const ORDERS_API = 'https://website-builder-122.onrender.com/api/orders';

export default function AdminOrders({ business, onBusinessUpdate, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'menu'
  const [filter, setFilter] = useState('all');
  const [riderPhone, setRiderPhone] = useState(
    business?.riderPhone || localStorage.getItem('cafe_rider_phone') || ''
  );
  const [riderSavedToast, setRiderSavedToast] = useState(false);

  // Menu form states + Base64 upload
  const [menu, setMenu] = useState(business?.menu || []);
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemCat, setNewItemCat] = useState('Specials');
  const [dishFile, setDishFile] = useState(null);
  const [dishPreview, setDishPreview] = useState('');
  const [uploadingDish, setUploadingDish] = useState(false);
  const prevCountRef = useRef(0);

  const playAlertSound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {}
  };

  const fetchOrders = async () => {
    try {
      const res = await axios.get(ORDERS_API, { withCredentials: true });
      const list = Array.isArray(res.data) ? res.data : [];
      if (prevCountRef.current > 0 && list.length > prevCountRef.current) {
        playAlertSound();
      }
      prevCountRef.current = list.length;
      setOrders(list);
    } catch (err) {
      if (err.response?.status === 401 && onLogout) onLogout();
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await axios
      .post('https://website-builder-122.onrender.com/api/auth/logout', {}, { withCredentials: true })
      .catch(() => {});
    if (onLogout) onLogout();
  };

  const handleSaveRider = (e) => {
    e.preventDefault();
    const cleaned = riderPhone.replace(/\D/g, '').slice(-10);
    setRiderPhone(cleaned);
    localStorage.setItem('cafe_rider_phone', cleaned);
    setRiderSavedToast(true);
    setTimeout(() => setRiderSavedToast(false), 2000);
  };

  const updateStatus = async (orderId, newStatus) => {
    try {
      await axios.patch(
        `${ORDERS_API}/${orderId}/status`,
        { status: newStatus },
        { withCredentials: true }
      );
      fetchOrders();
    } catch (err) {
      console.error('Status update failed:', err);
    }
  };

const handleSendToRider = async (order) => {
  const origin = window.location.origin;
  const riderUrl = `${origin}/rider/${order._id}`;
  const shortId = String(order._id || "").slice(-4).toUpperCase();

  const itemsList = (order.items || [])
    .map((i) => `- ${i.qty ?? i.quantity ?? 1}x ${i.name}`)
    .join("\n");

  const cleanCustomer = String(order.customerPhone || "")
    .replace(/\D/g, "")
    .slice(-10);
  const customerPart = cleanCustomer ? ` (+91${cleanCustomer})` : "";

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${order.address || ""}, Rourkela`
  )}`;

  const text = [
    `NEW DELIVERY - #${shortId}`,
    `Customer: ${order.customerName || "Customer"}${customerPart}`,
    `Address: ${order.address || "N/A"}`,
    `Customer Map: ${mapsUrl}`,
    `Items:\n${itemsList || "- See order"}`,
    `Collect: Rs. ${order.totalAmount ?? 0}`,
    "",
    "Please turn on your phone GPS & open this link to share live location with the customer:",
    riderUrl
  ].join("\n");

  const rawRider =
    order.riderPhone ||
    business?.riderPhone ||
    (typeof riderPhone !== "undefined" ? riderPhone : "");
  const cleanRider = String(rawRider).replace(/\D/g, "").slice(-10);

  const params = new URLSearchParams({ text });
  if (cleanRider.length === 10) {
    params.set("phone", `91${cleanRider}`);
  }
  const whatsappUrl = `https://api.whatsapp.com/send?${params.toString()}`;

  // 1. Open WhatsApp cleanly
  const a = document.createElement("a");
  a.href = whatsappUrl;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();

  // 2. Geocode address & push map card into customer AI chat
  setBusyId(order._id);
  try {
    const res = await axios.post(
      `${API_URL}/api/orders/${order._id}/dispatch-rider`,
      { origin },
      { withCredentials: true }
    );
    setOrders((prev) =>
      prev.map((o) => (o._id === order._id ? res.data : o))
    );
  } catch (err) {
    console.error("Failed to dispatch rider:", err);
  } finally {
    setBusyId(null);
  }
};

  const saveMenuToDB = async (updatedMenu) => {
    setMenu(updatedMenu);
    const res = await axios.put(
      'https://website-builder-122.onrender.com/api/cafes/menu',
      { menu: updatedMenu },
      { withCredentials: true }
    );
    if (onBusinessUpdate) onBusinessUpdate(res.data);
  };

  const handleDishFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDishFile(file);
    setDishPreview(URL.createObjectURL(file));
  };

  const handleAddMenuItem = async (e) => {
    e.preventDefault();
    if (!newItemName.trim() || !newItemPrice || uploadingDish) return;
    setUploadingDish(true);

    try {
      let imageUrl = 'https://unsplash.com';

      if (dishFile) {
        if (dishFile.size > 5 * 1024 * 1024) {
          alert('Please select an image smaller than 5 MB.');
          return;
        }
        imageUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(dishFile);
        });
      }

      const updated = [
        ...menu,
        {
          name: newItemName.trim(),
          price: Number(newItemPrice),
          category: newItemCat,
          image: imageUrl,
          available: true
        }
      ];

      setNewItemName('');
      setNewItemPrice('');
      setDishFile(null);
      setDishPreview('');
      await saveMenuToDB(updated);
    } finally {
      setUploadingDish(false);
    }
  };

  const toggleItemAvailability = async (idx) => {
    const updated = menu.map((item, i) =>
      i === idx ? { ...item, available: !item.available } : item
    );
    await saveMenuToDB(updated);
  };

  const deleteMenuItem = async (idx) => {
    const updated = menu.filter((_, i) => i !== idx);
    await saveMenuToDB(updated);
  };

  const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const filteredOrders = orders.filter((o) => (filter === 'all' ? true : o.status === filter));

  return (
    <div className="admin-page">
      <div className="admin-wrapper">
        <div className="admin-header">
          <div>
            <span className="admin-kicker">Owner Command Center • /{business?.slug}</span>
            <h1 className="admin-title">{business?.name || 'Café'} — Dashboard</h1>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="sync-btn"
              onClick={() => setActiveTab(activeTab === 'orders' ? 'menu' : 'orders')}
            >
              {activeTab === 'orders' ? 'Manage Menu' : '← Back to Orders'}
            </button>
            <button className="sync-btn" onClick={fetchOrders}>
              <RefreshCw size={14} /> Sync
            </button>
            <button className="sync-btn" onClick={handleLogout}>
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>

        {activeTab === 'menu' ? (
          <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: '20px' }}>
              Live Café Menu Manager
            </h2>
            <form
              onSubmit={handleAddMenuItem}
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
            >
              <input
                className="rider-input"
                style={{ flex: 2, minWidth: '160px' }}
                placeholder="Dish name (e.g. Masala Chai)"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                required
              />
              <input
                className="rider-input"
                style={{ width: '100px' }}
                type="number"
                placeholder="Price ₹"
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(e.target.value)}
                required
              />
              <input
                className="rider-input"
                style={{ width: '130px' }}
                placeholder="Category"
                value={newItemCat}
                onChange={(e) => setNewItemCat(e.target.value)}
              />

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '999px',
                  border: '1.5px dashed #C59B27',
                  backgroundColor: '#fbf6e9',
                  color: '#9E7916',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <ImagePlus size={14} />
                {dishFile ? dishFile.name.slice(0, 14) + '...' : 'Pick Dish Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleDishFileChange}
                  style={{ display: 'none' }}
                />
              </label>

              {dishPreview && (
                <img
                  src={dishPreview}
                  alt="Preview"
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    objectFit: 'cover',
                    border: '1px solid #C59B27'
                  }}
                />
              )}

              <button type="submit" className="rider-save-btn" disabled={uploadingDish}>
                <Plus size={14} /> {uploadingDish ? 'Uploading...' : 'Add Dish'}
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {menu.map((item, idx) => (
                <div
                  key={idx}
                  className="order-address"
                  style={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img
                      src={item.image || 'https://unsplash.com'}
                      alt={item.name}
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '10px',
                        objectFit: 'cover'
                      }}
                    />
                    <div>
                      <strong>{item.name}</strong>{' '}
                      <span style={{ color: 'var(--gold-dark)', fontWeight: 700 }}>
                        ₹{item.price}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          marginLeft: '8px'
                        }}
                      >
                        ({item.category})
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => toggleItemAvailability(idx)}
                      className={`status-btn ${item.available ? 'active-done' : ''}`}
                      style={{ padding: '6px 12px' }}
                    >
                      {item.available ? 'In Stock' : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMenuItem(idx)}
                      className="status-btn"
                      style={{ padding: '6px 10px', color: '#b91c1c' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <form className="rider-setup-bar" onSubmit={handleSaveRider}>
              <div className="rider-setup-left">
                <UserCheck size={18} color="#9E7916" />
                <div>
                  <p className="rider-setup-title">Delivery Boy WhatsApp</p>
                  <p className="rider-setup-sub">Save rider number once for 1-tap dispatch</p>
                </div>
              </div>
              <div className="rider-setup-right">
                <input
                  type="tel"
                  maxLength={10}
                  placeholder="98610XXXXX"
                  value={riderPhone}
                  onChange={(e) => setRiderPhone(e.target.value)}
                  className="rider-input"
                />
                <button type="submit" className="rider-save-btn">
                  {riderSavedToast ? '✓ Saved!' : 'Save'}
                </button>
              </div>
            </form>

            <div className="kpi-grid">
              <div className="kpi-card">
                <p className="kpi-label">Orders</p>
                <p className="kpi-value">{orders.length}</p>
              </div>
              <div className="kpi-card">
                <p className="kpi-label">Direct Revenue</p>
                <p className="kpi-value">₹{totalRevenue}</p>
              </div>
              <div className="kpi-card gold-highlight">
                <p className="kpi-label">Zomato Cut Saved</p>
                <p className="kpi-value">₹{Math.round(totalRevenue * 0.3)}</p>
              </div>
            </div>

            <div className="filter-bar">
              {['all', 'new', 'preparing', 'out_for_delivery', 'delivered'].map((tab) => (
                <button
                  key={tab}
                  className={`filter-tab ${filter === tab ? 'active' : ''}`}
                  onClick={() => setFilter(tab)}
                >
                  {tab.replace(/_/g, ' ').toUpperCase()}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="empty-state">
                No orders yet. Share <code>/{business?.slug}</code> with customers!
              </div>
            ) : (
              <div className="orders-grid">
                {filteredOrders.map((order) => (
                  <div key={order._id} className="order-card">
                    <div>
                      <div className="order-top">
                        <div>
                          <span className="order-meta">
                            #{order._id.slice(-4).toUpperCase()} • {order.orderType.toUpperCase()}
                          </span>
                          <h3 className="order-customer">{order.customerName}</h3>
                        </div>
                        <span className="order-total">₹{order.totalAmount}</span>
                      </div>
                      <div className="order-items">
                        {(order.items || []).map((i, idx) => (
                          <div key={idx} className="order-item-row">
                            <span>
                              {i.qty}x {i.name}
                            </span>
                            <span>₹{i.price * i.qty}</span>
                          </div>
                        ))}
                        {order.freeGiftAdded && (
                          <div className="free-gift-line">
                            <Gift size={14} /> Free {business?.freeGiftItem}
                          </div>
                        )}
                      </div>
                      <div className="order-address">
                        <MapPin size={16} color="#C59B27" />
                        <span>{order.address}</span>
                      </div>
                    </div>

                    <div>
                      <div className="action-row">
                        <a href={`tel:${order.customerPhone}`} className="btn-call">
                          <Phone size={14} /> Call {order.customerPhone}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleSendToRider(order)}
                          className="btn-rider"
                        >
                          <Truck size={14} /> Send to Rider
                        </button>
                      </div>
                      <div className="status-row">
                        <button
                          className={`status-btn ${order.status === 'preparing' ? 'active-gold' : ''}`}
                          onClick={() => updateStatus(order._id, 'preparing')}
                        >
                          <Clock size={12} /> Accept
                        </button>
                        <button
                          className={`status-btn ${order.status === 'out_for_delivery' ? 'active-gold' : ''}`}
                          onClick={() => updateStatus(order._id, 'out_for_delivery')}
                        >
                          <Truck size={12} /> On Way
                        </button>
                        <button
                          className={`status-btn ${order.status === 'delivered' ? 'active-done' : ''}`}
                          onClick={() => updateStatus(order._id, 'delivered')}
                        >
                          <CheckCircle2 size={12} /> Done
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}