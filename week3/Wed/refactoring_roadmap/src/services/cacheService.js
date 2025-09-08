// Mock CacheService for dependency analysis
class CacheService {
    constructor() {
        this.cache = new Map();
    }

    async get(key) {
        return this.cache.get(key);
    }

    async set(key, value, ttl = 3600) {
        this.cache.set(key, value);
        if (ttl > 0) {
            setTimeout(() => this.cache.delete(key), ttl * 1000);
        }
        return true;
    }

    async delete(key) {
        return this.cache.delete(key);
    }

    async clear() {
        this.cache.clear();
        return true;
    }
}

module.exports = { CacheService };