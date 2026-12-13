import express from "express";
import cors from "cors";
import session from "express-session";
import ConnectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import router from "./routes/index.js";
import { apiLimiter } from "./middleware/rate-limit.js";

const PgSession = ConnectPgSimple(session);
const app = express();

app.disable("x-powered-by");

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

if (!process.env.SESSION_SECRET) {
  console.warn("WARNING: SESSION_SECRET is not set; using fallback development secret.");
}

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "user_sessions",
      createTableIfMissing: true,
      errorLog: (err) => console.error("Session store warning:", err?.message || err),
    }),
    secret: process.env.SESSION_SECRET || "dev-campus-share-hub-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    },
  }),
);

app.use("/api", apiLimiter, router);

// Global Error Handler to prevent stack trace leaks
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  if (res.headersSent) {
    return next(err);
  }
  res.status(err.status || 500).json({
    error: "Server Error",
    message: "An internal server error occurred",
  });
});

export default app;
