import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import axios from "axios";
import CafeDirectory from "./pages/CafeDirectory";
import CustomerChat from "./pages/CustomerChat";
import AdminOrders from "./pages/AdminOrders";
import AdminLogin from "./pages/AdminLogin";
import RiderTracker from "./pages/RiderTracker";
import OrderTracking from "./pages/OrderTracking";
import RiderDashboard from "./pages/RiderDashboard";

const API_URL = "https://website-builder-122.onrender.com";

function ProtectedAdminRoute() {
  const [status, setStatus] = useState("checking"); // checking | guest | setup | authed
  const [business, setBusiness] = useState(null);

  useEffect(() => {
    let active = true;

    axios
      .get(`${API_URL}/api/auth/me`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        if (res.data?.needsSetup) {
          setBusiness(null);
          setStatus("setup");
        } else {
          setBusiness(res.data?.business || null);
          setStatus("authed");
        }
      })
      .catch(() => {
        if (!active) return;
        setBusiness(null);
        setStatus("guest");
      });

    return () => {
      active = false;
    };
  }, []);

  if (status === "checking") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontWeight: 600,
        }}
      >
        Verifying Owner Session...
      </div>
    );
  }

  if (status === "guest" || status === "setup") {
    return (
      <AdminLogin
        initialStep={status === "setup" ? "setup" : "login"}
        onSuccess={(biz) => {
          setBusiness(biz || null);
          setStatus(biz ? "authed" : "setup");
        }}
      />
    );
  }

  return (
    <AdminOrders
      business={business}
      onBusinessUpdate={(biz) => {
        setBusiness(biz);
        if (!biz) setStatus("setup");
      }}
      onLogout={() => {
        setBusiness(null);
        setStatus("guest");
      }}
    />
  );
}

function FloatingNav() {
  const { pathname } = useLocation();

  if (
    pathname.startsWith("/track/") ||
    pathname.startsWith("/rider/") ||
    pathname.startsWith("/rider-dashboard")
  ) {
    return null;
  }

  const isAdmin = pathname === "/admin";
  return (
    <Link
      to={isAdmin ? "/" : "/admin"}
      style={{
        position: "fixed",
        bottom: "16px",
        right: "16px",
        padding: "10px 16px",
        borderRadius: "999px",
        backgroundColor: "#FFFFFF",
        color: "#111111",
        border: "1.5px solid #C59B27",
        fontSize: "12px",
        fontWeight: "700",
        textDecoration: "none",
        zIndex: 100,
        boxShadow: "0 8px 24px rgba(17, 17, 17, 0.12)",
      }}
    >
      {isAdmin ? "← All Cafés" : "Owner Admin →"}
    </Link>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CafeDirectory />} />
        <Route path="/admin" element={<ProtectedAdminRoute />} />
        <Route path="/rider/:orderId" element={<RiderTracker />} />
        <Route path="/track/:orderId" element={<OrderTracking />} />
        <Route path="/rider-dashboard" element={<RiderDashboard />} />
        <Route path="/:slug" element={<CustomerChat />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <FloatingNav />
    </BrowserRouter>
  );
}
