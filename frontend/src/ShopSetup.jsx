import { useState } from 'react';
import axios from 'axios';
import { Store, Link2, Phone, MapPin, Truck, ArrowRight } from 'lucide-react';

const SETUP_API = 'http://localhost:5000/api/auth/setup';

export default function ShopSetup({ initialBusiness, onComplete }) {
  const [name, setName] = useState(initialBusiness?.name || '');
  const [slug, setSlug] = useState(initialBusiness?.slug || '');
  const [phone, setPhone] = useState(initialBusiness?.phone || '');
  const [riderPhone, setRiderPhone] = useState(initialBusiness?.riderPhone || '');
  const [address, setAddress] = useState(initialBusiness?.address || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      const res = await axios.post(
        SETUP_API,
        {
          name: name.trim(),
          slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''),
          phone: phone.replace(/\D/g, '').slice(-10),
          riderPhone: riderPhone.replace(/\D/g, '').slice(-10),
          address: address.trim(),
        },
        { withCredentials: true }
      );
      onComplete(res.data.business);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save shop details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <span style={styles.kicker}>First-Time Setup</span>
        <h1 style={styles.title}>Configure Your Shop</h1>
        <p style={styles.sub}>
          These details appear on your main dashboard and scope orders to your store.
        </p>

        {error && <div style={styles.error}>{error}</div>}

        <label style={styles.label}>Shop Name</label>
        <div style={styles.inputWrap}>
          <Store size={16} color="#D4AF37" />
          <input
            value={name}
            onChange={(e) => {
              const val = e.target.value;
              setName(val);
              if (!initialBusiness?.slug) {
                setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
              }
            }}
            placeholder="e.g. The Velvet Roast"
            required
            style={styles.input}
          />
        </div>

        <label style={styles.label}>Store Slug</label>
        <div style={styles.inputWrap}>
          <Link2 size={16} color="#D4AF37" />
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            placeholder="e.g. velvet-roast"
            required
            style={styles.input}
          />
        </div>

        <label style={styles.label}>Owner Mobile (10 digits)</label>
        <div style={styles.inputWrap}>
          <Phone size={16} color="#D4AF37" />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="9876543210"
            required
            style={styles.input}
          />
        </div>

        <label style={styles.label}>Default Rider WhatsApp (optional)</label>
        <div style={styles.inputWrap}>
          <Truck size={16} color="#D4AF37" />
          <input
            value={riderPhone}
            onChange={(e) => setRiderPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="98610XXXXX"
            style={styles.input}
          />
        </div>

        <label style={styles.label}>Area / Address</label>
        <div style={styles.inputWrap}>
          <MapPin size={16} color="#D4AF37" />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Sector 19, Rourkela"
            style={styles.input}
          />
        </div>

        <button type="submit" disabled={saving} style={styles.btn}>
          {saving ? 'Saving...' : 'Save & View Orders & Products'}
          <ArrowRight size={16} />
        </button>
      </form>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#0A0A0A',
    color: '#FAFAFA',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    fontFamily: 'system-ui, sans-serif',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    background: '#141414',
    border: '1px solid #262626',
    borderRadius: 16,
    padding: 28,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  kicker: { fontSize: 12, color: '#D4AF37', fontWeight: 700, letterSpacing: '0.06em' },
  title: { margin: 0, fontSize: 24 },
  sub: { margin: '0 0 8px', fontSize: 13, color: '#A1A1AA' },
  error: {
    background: 'rgba(239,68,68,0.14)',
    border: '1px solid rgba(239,68,68,0.4)',
    color: '#FCA5A5',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
  label: { fontSize: 12, color: '#D4D4D8', fontWeight: 600, marginTop: 4 },
  inputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: '#0A0A0A',
    border: '1px solid #262626',
    borderRadius: 10,
    padding: '10px 12px',
  },
  input: { flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#FAFAFA' },
  btn: {
    marginTop: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#D4AF37',
    color: '#0A0A0A',
    border: 'none',
    borderRadius: 10,
    padding: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
};