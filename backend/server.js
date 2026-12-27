require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const app = express();

// Trust Render's HTTPS reverse proxy so req.protocol / generated URLs respect TLS
app.set("trust proxy", 1);

const PORT = process.env.PORT || 5000;
const PUBLIC_ORIGIN = (
  process.env.PUBLIC_BACKEND_URL || "https://website-builder-122.onrender.com"
).replace(/\/$/, "");

const uploadsDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const allowedOrigins = [
  "https://do-crazy-business.onrender.com",
  "https://website-builder-1-fmlx.onrender.com",
  "http://localhost:5173",
  "http://localhost:3000",
];

app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/$/, "") : "";
      if (!origin || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Serve uploaded images with explicit HTTPS-safe headers
app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "7d",
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

// Helper for routes/controllers when building or normalizing upload URLs
const toHttpsUploadUrl = (url = "") => {
  if (typeof url !== "string" || !url) return url;
  if (url.startsWith("/uploads/")) return `${PUBLIC_ORIGIN}${url}`;
  return url.replace(
    /^http:\/\/(website-builder-122\.onrender\.com)/i,
    "https://$1"
  );
};

app.locals.toHttpsUploadUrl = toHttpsUploadUrl;

// Safe response normalizer: serialize Mongoose docs/ObjectIds first, then rewrite URLs
app.use((req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (payload) => {
    if (payload === undefined || payload === null) {
      return originalJson(payload);
    }

    let plain;
    try {
      plain = JSON.parse(JSON.stringify(payload));
    } catch {
      return originalJson(payload);
    }

    const normalize = (value) => {
      if (Array.isArray(value)) return value.map(normalize);
      if (value && typeof value === "object") {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
          if (
            ["image", "coverImage", "logo"].includes(k) &&
            typeof v === "string"
          ) {
            out[k] = toHttpsUploadUrl(v);
          } else {
            out[k] = normalize(v);
          }
        }
        return out;
      }
      return value;
    };

    return originalJson(normalize(plain));
  };
  next();
});

app.get("/health", (req, res) => {
  res.json({ ok: true, dbState: mongoose.connection.readyState });
});

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/cafes", require("./routes/cafes"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/chat", require("./routes/chat"));

// Central error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || "Internal server error",
  });
});

async function start() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing in environment variables.");
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});