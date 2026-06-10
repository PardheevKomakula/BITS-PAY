// Simple in-memory cache for Firebase data
class DataCache {
  constructor() {
    this.cache = new Map();
    this.cacheExpiry = new Map();
    this.defaultTTL = 5 * 60 * 1000; // 5 minutes default TTL
  }

  // Set data in cache with TTL (Time To Live)
  set(key, data, ttl = this.defaultTTL) {
    this.cache.set(key, data);
    this.cacheExpiry.set(key, Date.now() + ttl);
    console.log(`💾 Cached data for key: ${key} (TTL: ${ttl/1000}s)`);
  }

  // Get data from cache if not expired
  get(key) {
    const expiry = this.cacheExpiry.get(key);
    
    if (!expiry || Date.now() > expiry) {
      // Cache expired or doesn't exist
      this.cache.delete(key);
      this.cacheExpiry.delete(key);
      console.log(`❌ Cache miss/expired for key: ${key}`);
      return null;
    }

    console.log(`✅ Cache hit for key: ${key}`);
    return this.cache.get(key);
  }

  // Check if key exists and is not expired
  has(key) {
    return this.get(key) !== null;
  }

  // Clear specific key
  delete(key) {
    this.cache.delete(key);
    this.cacheExpiry.delete(key);
    console.log(`🗑️ Cleared cache for key: ${key}`);
  }

  // Clear all cache
  clear() {
    this.cache.clear();
    this.cacheExpiry.clear();
    console.log(`🧹 Cleared all cache`);
  }

  // Clear cache by pattern (e.g., all payment-related cache)
  clearByPattern(pattern) {
    let clearedCount = 0;
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.delete(key);
        clearedCount++;
      }
    }
    console.log(`🧹 Cleared ${clearedCount} cache entries matching pattern: ${pattern}`);
    return clearedCount;
  }

  // Invalidate related caches when data changes
  invalidateRelated(dataType) {
    const patterns = {
      'payments': ['payments_', 'dashboard_metrics'],
      'students': ['students_', 'dashboard_metrics'],
      'transactions': ['payments_', 'dashboard_metrics'],
      'dashboard': ['dashboard_metrics']
    };

    const patternsToInvalidate = patterns[dataType] || [];
    let totalCleared = 0;

    patternsToInvalidate.forEach(pattern => {
      totalCleared += this.clearByPattern(pattern);
    });

    console.log(`🔄 Invalidated ${totalCleared} cache entries for data type: ${dataType}`);
    return totalCleared;
  }

  // Get cache stats
  getStats() {
    const now = Date.now();
    const validKeys = Array.from(this.cacheExpiry.entries())
      .filter(([key, expiry]) => now <= expiry)
      .map(([key]) => key);

    return {
      totalKeys: this.cache.size,
      validKeys: validKeys.length,
      expiredKeys: this.cache.size - validKeys.length,
      keys: validKeys
    };
  }
}

// Create singleton instance
const dataCache = new DataCache();

module.exports = dataCache;