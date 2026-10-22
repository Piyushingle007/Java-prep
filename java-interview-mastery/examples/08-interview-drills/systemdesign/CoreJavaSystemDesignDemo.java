package com.interview.mastery.drills;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Demonstrates In-Memory Low-Level System Design Components in Core Java:
 * 1. Thread-safe LRU Cache with Time-To-Live (TTL) expiration.
 * 2. Token Bucket Rate Limiter with burst capacity and refill rate.
 */
public class CoreJavaSystemDesignDemo {

    // 1. Thread-Safe In-Memory LRU Cache with TTL
    public static class TtlLruCache<K, V> {
        private final int capacity;
        private final long ttlMillis;
        private final ReentrantLock lock = new ReentrantLock();

        private static class CacheEntry<V> {
            final V value;
            final long expiresAt;

            CacheEntry(V value, long ttlMillis) {
                this.value = value;
                this.expiresAt = System.currentTimeMillis() + ttlMillis;
            }

            boolean isExpired() {
                return System.currentTimeMillis() > expiresAt;
            }
        }

        private final Map<K, CacheEntry<V>> map;

        public TtlLruCache(int capacity, long ttlMillis) {
            this.capacity = capacity;
            this.ttlMillis = ttlMillis;
            this.map = new LinkedHashMap<>(capacity, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<K, CacheEntry<V>> eldest) {
                    return size() > TtlLruCache.this.capacity;
                }
            };
        }

        public void put(K key, V value) {
            lock.lock();
            try {
                map.put(key, new CacheEntry<>(value, ttlMillis));
            } finally {
                lock.unlock();
            }
        }

        public V get(K key) {
            lock.lock();
            try {
                CacheEntry<V> entry = map.get(key);
                if (entry == null) return null;
                if (entry.isExpired()) {
                    map.remove(key);
                    return null;
                }
                return entry.value;
            } finally {
                lock.unlock();
            }
        }

        public int size() {
            lock.lock();
            try {
                return map.size();
            } finally {
                lock.unlock();
            }
        }
    }

    // 2. Token Bucket Rate Limiter
    public static class TokenBucketRateLimiter {
        private final long capacity;
        private final double refillRatePerSec;
        private double tokens;
        private long lastRefillTimestamp;
        private final ReentrantLock lock = new ReentrantLock();

        public TokenBucketRateLimiter(long capacity, double refillRatePerSec) {
            this.capacity = capacity;
            this.refillRatePerSec = refillRatePerSec;
            this.tokens = capacity;
            this.lastRefillTimestamp = System.nanoTime();
        }

        public boolean tryAcquire(long requiredTokens) {
            lock.lock();
            try {
                refill();
                if (tokens >= requiredTokens) {
                    tokens -= requiredTokens;
                    return true;
                }
                return false;
            } finally {
                lock.unlock();
            }
        }

        private void refill() {
            long now = System.nanoTime();
            double seconds = (now - lastRefillTimestamp) / 1_000_000_000.0;
            tokens = Math.min(capacity, tokens + seconds * refillRatePerSec);
            lastRefillTimestamp = now;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Thread-Safe In-Memory LRU Cache with TTL ===");
        TtlLruCache<String, String> cache = new TtlLruCache<>(2, 200); // 2 capacity, 200ms TTL

        cache.put("user:1", "Alice");
        cache.put("user:2", "Bob");
        System.out.println("Get user:1: " + cache.get("user:1")); // user:1 accessed (MRU)

        cache.put("user:3", "Charlie"); // Evicts LRU ("user:2")
        System.out.println("Get user:2 (expected null, evicted): " + cache.get("user:2"));
        System.out.println("Get user:3: " + cache.get("user:3"));

        System.out.println("Sleeping 250ms for TTL expiration...");
        Thread.sleep(250);
        System.out.println("Get user:1 after TTL (expected null): " + cache.get("user:1"));

        System.out.println("\n=== 2. Token Bucket Rate Limiter ===");
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(3, 1.0); // 3 capacity, 1 token/sec

        for (int i = 1; i <= 5; i++) {
            boolean allowed = limiter.tryAcquire(1);
            System.out.printf("Request %d: %s%n", i, allowed ? "ALLOWED" : "REJECTED (Rate limit exceeded)");
        }
    }
}
