import mysql from 'mysql2/promise';

const isCloudDb = process.env.DB_HOST && !process.env.DB_HOST.includes('localhost') && !process.env.DB_HOST.includes('127.0.0.1');

const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME ?? 'ayngarntex',
    port: Number(process.env.DB_PORT ?? 3306),
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 10, // Maximum number of idle connections
    idleTimeout: 20000, // Recycle idle connections before cloud DB drops them
    enableKeepAlive: true, // Keep connection active
    keepAliveInitialDelay: 5000, // Delay before sending keep-alive packets (5s)
    ssl: isCloudDb ? { rejectUnauthorized: false, minVersion: 'TLSv1.2' } : undefined,
});

const TRANSIENT_DB_ERRORS = new Set([
    'ECONNRESET',
    'PROTOCOL_CONNECTION_LOST',
    'ETIMEDOUT',
    'EPIPE',
    'ECONNREFUSED',
]);

const origQuery = pool.query.bind(pool);
const origExecute = pool.execute.bind(pool);

const withRetry = <T extends (...args: any[]) => Promise<any>>(fn: T): T => {
    return (async (...args: any[]) => {
        try {
            return await fn(...args);
        } catch (err: any) {
            if (err && TRANSIENT_DB_ERRORS.has(err.code)) {
                return await fn(...args);
            }
            throw err;
        }
    }) as T;
};

pool.query = withRetry(origQuery);
pool.execute = withRetry(origExecute);

export default pool;
