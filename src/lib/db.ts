import mysql from "mysql2/promise";

const globalForDb = global as unknown as { pool: mysql.Pool | undefined };

export function getDbPool() {
  if (!globalForDb.pool) {
    const {
      DB_HOST,
      DB_PORT,
      DB_NAME,
      DB_USER,
      DB_PASSWORD,
    } = process.env as Record<string, string | undefined>;

    console.log("DB Config check (New Pool):", {
      hasHost: !!DB_HOST,
      hasName: !!DB_NAME,
      hasUser: !!DB_USER,
      hasPassword: DB_PASSWORD !== undefined,
      host: DB_HOST?.substring(0, 10) + "...",
      port: DB_PORT || "3306"
    });

    if (!DB_HOST || !DB_NAME || !DB_USER || DB_PASSWORD === undefined) {
      console.error("Missing DB env vars:", { DB_HOST, DB_NAME, DB_USER, hasPassword: DB_PASSWORD !== undefined });
      throw new Error("Las variables de entorno de la base de datos no están configuradas correctamente");
    }

    const dbConfig: any = {
      host: DB_HOST,
      port: DB_PORT ? Number(DB_PORT) : 3306,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      connectionLimit: 20,
      connectTimeout: 60000,
      charset: "utf8mb4",
      timezone: "-05:00",
      idleTimeout: 300000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    };

    if (process.env.NODE_ENV === 'production') {
      dbConfig.ssl = false;
    } else {
      dbConfig.ssl = false;
    }

    globalForDb.pool = mysql.createPool(dbConfig);
  }
  return globalForDb.pool;
}
