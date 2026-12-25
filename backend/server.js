const dns = require("dns");
require("dotenv").config();
dns.setDefaultResultOrder("ipv4first");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const path = require("path");

const app = express();

// 1. Security & parsers
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: [
      "https://website-builder-1-fmlx.onrender.com",
      "https://website-builder-122.onrender.com",
      "http://localhost:5173",
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));
app.use(cookieParser());

// 2. Uploaded assets
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// 3. API routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/cafes", require("./routes/cafes"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/upload", require("./routes/upload"));
app.use("/api/track", require("./routes/tracking"));

// 4. SPA static build & fallback (must come AFTER /api and /uploads)
const distDir = path.join(__dirname, "../frontend/dist");
app.use(express.static(distDir));
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  res.sendFile(path.join(distDir, "index.html"));
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected");
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });