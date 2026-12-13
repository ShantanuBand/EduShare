import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import slowDown from "express-slow-down";

const AUTH_WINDOW_MS = Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS) || 15 * 60 * 1000;
const AUTH_DELAY_AFTER = Number(process.env.RATE_LIMIT_AUTH_DELAY_AFTER) || 10;
const AUTH_MAX_IP = Number(process.env.RATE_LIMIT_AUTH_MAX_IP) || 60;
const AUTH_MAX_ACCOUNT = Number(process.env.RATE_LIMIT_AUTH_MAX_ACCOUNT) || 20;

const PUBLIC_WINDOW_MS = Number(process.env.RATE_LIMIT_PUBLIC_WINDOW_MS) || 15 * 60 * 1000;
const PUBLIC_MAX = Number(process.env.RATE_LIMIT_PUBLIC_MAX) || 200;

const AUTHENTICATED_WINDOW_MS = Number(process.env.RATE_LIMIT_AUTHED_WINDOW_MS) || 15 * 60 * 1000;
const AUTHENTICATED_MAX = Number(process.env.RATE_LIMIT_AUTHED_MAX) || 500;

const calculateExponentialDelay = (hitsArg) => {
  const hits = typeof hitsArg === "number" ? hitsArg : (hitsArg?.hits ?? hitsArg?.totalHits ?? 1);
  const overLimit = hits - AUTH_DELAY_AFTER;
  const delay = Math.pow(2, overLimit > 0 ? overLimit : 0) * 300;
  return Math.min(delay, 10000);
};

const ipKey = (req) => ipKeyGenerator(req.ip || "127.0.0.1");

const authIpSlowDown = slowDown({
  windowMs: AUTH_WINDOW_MS,
  delayAfter: AUTH_DELAY_AFTER,
  keyGenerator: ipKey,
  delayMs: (used) => calculateExponentialDelay(used),
});

const authIpRateLimit = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  max: AUTH_MAX_IP,
  keyGenerator: ipKey,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts from this IP, please try again later." },
});

const authAccountSlowDown = slowDown({
  windowMs: AUTH_WINDOW_MS,
  delayAfter: AUTH_DELAY_AFTER,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return email ? `acct_${email}` : ipKey(req);
  },
  delayMs: (used) => calculateExponentialDelay(used),
});

const authAccountRateLimit = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  max: AUTH_MAX_ACCOUNT,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return email ? `acct_${email}` : ipKey(req);
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts for this account, please try again later." },
});

export const authLimiter = [
  authIpSlowDown,
  authIpRateLimit,
  authAccountSlowDown,
  authAccountRateLimit,
];

export const publicLimiter = rateLimit({
  windowMs: PUBLIC_WINDOW_MS,
  max: PUBLIC_MAX,
  keyGenerator: ipKey,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

export const authenticatedLimiter = rateLimit({
  windowMs: AUTHENTICATED_WINDOW_MS,
  max: AUTHENTICATED_MAX,
  keyGenerator: (req) => (req.session?.userId ? `user_${req.session.userId}` : ipKey(req)),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

export const apiLimiter = (req, res, next) => {
  if (req.session?.userId) {
    return authenticatedLimiter(req, res, next);
  }
  return publicLimiter(req, res, next);
};

const AI_WINDOW_MS = Number(process.env.RATE_LIMIT_AI_WINDOW_MS) || 15 * 60 * 1000;
const AI_MAX_REQUESTS = Number(process.env.RATE_LIMIT_AI_MAX) || 120;

export const aiLimiter = rateLimit({
  windowMs: AI_WINDOW_MS,
  max: AI_MAX_REQUESTS,
  keyGenerator: (req) => (req.session?.userId ? `ai_user_${req.session.userId}` : ipKey(req)),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Rate limit exceeded", message: "Too many AI requests. Please wait a moment and try again." },
});
