import { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldCheck, User, Lock, Eye, EyeOff, ArrowRight, Store, KeyRound, ImagePlus } from 'lucide-react';
import './AdminLogin.css';

const AUTH_API = 'https://website-builder-122.onrender.com/api/auth';
const UPLOAD_API = 'https://website-builder-122.onrender.com/api/upload';

export default function AdminLogin({ initialStep = 'login', onSuccess }) {
  const [step, setStep] = useState(initialStep); // 'login' | 'setup' | 'founder'
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  // Step 2: Business Details + File Upload
  const [shopName, setShopName] = useState('');
  const [slug, setSlug] = useState('');
  const [phone, setPhone] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [address, setAddress] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');

  // Founder Partner Generator states
  const [masterSecret, setMasterSecret] = useState('');
  const [newPartnerUser, setNewPartnerUser] = useState('');
  const [newPartnerPin, setNewPartnerPin] = useState('');
  const [generatedCreds, setGeneratedCreds] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post(
        `${AUTH_API}/login`,
        { username, pin },
        { withCredentials: true }
      );

      if (res.data.needsSetup) {
        setStep('setup');
      } else {
        onSuccess(res.data.business);
      }
    } catch (err) {
      setPin('');
      setError(err.response?.data?.error || 'Wrong Username or PIN. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSetup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let uploadedCoverUrl = '';

      if (coverFile) {
        const formData = new FormData();
        formData.append('image', coverFile);
        const uploadRes = await axios.post(UPLOAD_API, formData, {
          withCredentials: true,
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        uploadedCoverUrl = uploadRes.data.imageUrl;
      }

      const res = await axios.post(
        `${AUTH_API}/setup`,
        {
          name: shopName,
          slug,
          phone,
          riderPhone,
          address,
          coverImage: uploadedCoverUrl
        },
        { withCredentials: true }
      );
      onSuccess(res.data.business);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save business details.');
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePartner = async (e) => {
    e.preventDefault();
    setError('');
    setGeneratedCreds(null);
    setLoading(true);

    const pinToUse = newPartnerPin.trim() || String(Math.floor(1000 + Math.random() * 9000));

    try {
      const res = await axios.post(`${AUTH_API}/create-partner`, {
        masterSecret,
        username: newPartnerUser,
        pin: pinToUse
      });
      setGeneratedCreds({ username: res.data.username, pin: res.data.pin });
      setNewPartnerUser('');
      setNewPartnerPin('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate partner login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-badge">
          {step === 'login' && <ShieldCheck size={26} color="#D4AF37" />}
          {step === 'setup' && <Store size={26} color="#D4AF37" />}
          {step === 'founder' && <KeyRound size={26} color="#D4AF37" />}
        </div>

        <span className="login-kicker">
          {step === 'login' && 'Partner Café Access'}
          {step === 'setup' && 'Step 2 • Your Business Profile'}
          {step === 'founder' && 'Founder Credential Generator'}
        </span>

        <h1 className="login-title">
          {step === 'login' && 'Owner Dashboard Login'}
          {step === 'setup' && 'Add Your Café Details'}
          {step === 'founder' && 'Issue Partner Login'}
        </h1>

        <p className="login-sub">
          {step === 'login' && 'Enter the Username and PIN issued with your subscription.'}
          {step === 'setup' && 'Upload your café photo & details to launch your private dashboard.'}
          {step === 'founder' && 'Generate a unique Username & PIN for a newly subscribed café.'}
        </p>

        {/* VIEW 1: OWNER LOGIN */}
        {step === 'login' && (
          <form className="login-form" onSubmit={handleLogin}>
            <div className="field-group">
              <label className="field-label">Owner Username</label>
              <div className="input-wrap">
                <User size={16} className="input-icon" />
                <input
                  type="text"
                  required
                  placeholder="Enter issued username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="login-input"
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">Security PIN</label>
              <div className="input-wrap">
                <Lock size={16} className="input-icon" />
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="login-input"
                />
                <button
                  type="button"
                  className="pin-toggle-btn"
                  onClick={() => setShowPin(!showPin)}
                >
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && <div className="login-error">⚠️ {error}</div>}

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? 'Verifying...' : 'Access My Dashboard'}
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {/* VIEW 2: FIRST-TIME BUSINESS SETUP + FILE UPLOAD */}
        {step === 'setup' && (
          <form className="login-form" onSubmit={handleSetup}>
            <div className="field-group">
              <label className="field-label">Café / Cloud Kitchen Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Jaya Cafe"
                value={shopName}
                onChange={(e) => {
                  const val = e.target.value;
                  setShopName(val);
                  setSlug(val.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-'));
                }}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Direct Ordering Link Slug</label>
              <input
                type="text"
                required
                placeholder="e.g. jaya-cafe"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Owner 10-Digit Mobile</label>
              <input
                type="tel"
                maxLength={10}
                required
                placeholder="9861012345"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Delivery Boy Mobile (Optional)</label>
              <input
                type="tel"
                maxLength={10}
                placeholder="98610XXXXX"
                value={riderPhone}
                onChange={(e) => setRiderPhone(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Café Address</label>
              <input
                type="text"
                required
                placeholder="e.g. Koelnagar, Rourkela"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Upload Café Cover Photo</label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '14px',
                  borderRadius: '14px',
                  border: '1.5px dashed #C59B27',
                  backgroundColor: '#fbf6e9',
                  color: '#9E7916',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <ImagePlus size={18} />
                {coverFile ? coverFile.name : 'Choose Photo from Device / Gallery'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>

              {coverPreview && (
                <img
                  src={coverPreview}
                  alt="Café Preview"
                  style={{
                    width: '100%',
                    height: '130px',
                    objectFit: 'cover',
                    borderRadius: '12px',
                    marginTop: '8px',
                    border: '1px solid #C59B27'
                  }}
                />
              )}
            </div>

            {error && <div className="login-error">⚠️ {error}</div>}

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? 'Uploading & Creating...' : 'Launch My Dashboard'}
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {/* VIEW 3: FOUNDER PARTNER GENERATOR */}
        {step === 'founder' && (
          <form className="login-form" onSubmit={handleGeneratePartner}>
            <div className="field-group">
              <label className="field-label">Founder Master Secret</label>
              <input
                type="password"
                required
                placeholder="Enter MASTER_ADMIN_SECRET"
                value={masterSecret}
                onChange={(e) => setMasterSecret(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">New Café Username</label>
              <input
                type="text"
                required
                placeholder="e.g. jayacafe"
                value={newPartnerUser}
                onChange={(e) => setNewPartnerUser(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Custom 4-Digit PIN (Leave blank for auto-random)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Auto-generates 4-digit PIN"
                value={newPartnerPin}
                onChange={(e) => setNewPartnerPin(e.target.value)}
                className="login-input"
                style={{ paddingLeft: '14px' }}
              />
            </div>

            {error && <div className="login-error">⚠️ {error}</div>}

            {generatedCreds && (
              <div style={{ padding: '12px', borderRadius: '12px', background: '#fbf6e9', border: '1px solid #C59B27', fontSize: '13px' }}>
                <p style={{ fontWeight: 700, color: '#9E7916' }}>✅ Share with Café Owner:</p>
                <p style={{ marginTop: '4px' }}>Username: <strong>{generatedCreds.username}</strong></p>
                <p>Security PIN: <strong>{generatedCreds.pin}</strong></p>
              </div>
            )}

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? 'Generating...' : 'Generate Partner Credentials'}
            </button>
          </form>
        )}

        <div className="security-footer" style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Lock size={12} color="#9E7916" /> HttpOnly JWT Secured
          </span>
          <button
            type="button"
            onClick={() => {
              setError('');
              setGeneratedCreds(null);
              setStep(step === 'founder' ? 'login' : 'founder');
            }}
            style={{ background: 'none', border: 'none', color: '#9E7916', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
          >
            {step === 'founder' ? '← Back to Login' : 'Founder: Issue PIN'}
          </button>
        </div>
      </div>
    </div>
  );
}
