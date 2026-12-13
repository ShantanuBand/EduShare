import dns from "node:dns";
import net from "node:net";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";

dns.setDefaultResultOrder("ipv4first");
if (typeof net.setDefaultAutoSelectFamily === "function") {
  net.setDefaultAutoSelectFamily(false);
}

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const dnsCache = new Map();
const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(["8.8.8.8", "1.1.1.1"]);

function resilientLookup(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  const cached = dnsCache.get(hostname);
  if (cached && cached.expires > Date.now()) {
    if (options?.all) {
      return callback(null, [{ address: cached.ip, family: 4 }]);
    }
    return callback(null, cached.ip, 4);
  }
  dns.lookup(hostname, { family: 4 }, (err, address) => {
    if (!err && address) {
      dnsCache.set(hostname, { ip: address, expires: Date.now() + 5 * 60 * 1000 });
      if (options?.all) return callback(null, [{ address, family: 4 }]);
      return callback(null, address, 4);
    }
    fallbackResolver.resolve4(hostname, (rErr, addresses) => {
      if (!rErr && addresses?.length > 0) {
        const ip = addresses[0];
        dnsCache.set(hostname, { ip, expires: Date.now() + 5 * 60 * 1000 });
        if (options?.all) return callback(null, [{ address: ip, family: 4 }]);
        return callback(null, ip, 4);
      }
      return callback(err || rErr);
    });
  });
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  idleTimeoutMillis: 20000,
  connectionTimeoutMillis: 15000,
  stream: () => {
    const socket = new net.Socket();
    const origConnect = socket.connect.bind(socket);
    socket.connect = (port, host, ...rest) =>
      origConnect({ port, host, lookup: resilientLookup }, ...rest);
    return socket;
  },
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

export const db = drizzle(pool, { schema });

export * from "./schema/index.js";
