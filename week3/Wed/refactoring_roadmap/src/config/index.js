// Mock configuration for dependency analysis
module.exports = {
    JWT_SECRET: 'your-jwt-secret-key',
    DB_CONNECTION: 'sqlite::memory:',
    CACHE_TTL: 3600,
    PASSWORD_SALT_ROUNDS: 10,
    TOKEN_EXPIRY: {
        ACCESS_TOKEN: '15m',
        REFRESH_TOKEN: '7d'
    },
    EMAIL: {
        FROM: 'noreply@example.com',
        SMTP_HOST: 'localhost',
        SMTP_PORT: 587
    },
    LOGGING: {
        LEVEL: 'info',
        FORMAT: 'json'
    }
};