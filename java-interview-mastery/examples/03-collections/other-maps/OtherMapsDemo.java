package com.interview.mastery.collections;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Demonstrates Specialized Map Implementations:
 * 1. LinkedHashMap LRU Cache eviction (removeEldestEntry)
 * 2. IdentityHashMap using == reference equality
 * 3. WeakHashMap automatic entry reclamation via WeakReference keys
 * 4. ConcurrentHashMap atomic operations (compute, merge)
 */
public class OtherMapsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. LinkedHashMap LRU Cache Eviction ===");
        testLRUCache();

        System.out.println("\n=== 2. IdentityHashMap vs Standard HashMap ===");
        testIdentityHashMap();

        System.out.println("\n=== 3. WeakHashMap Garbage Collection Clean-up ===");
        testWeakHashMap();

        System.out.println("\n=== 4. ConcurrentHashMap Atomic Compute & Merge ===");
        testConcurrentHashMap();
    }

    static void testLRUCache() {
        // LRU Cache with capacity 3
        Map<String, String> lruCache = new LinkedHashMap<>(4, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, String> eldest) {
                return size() > 3;
            }
        };

        lruCache.put("k1", "Page1");
        lruCache.put("k2", "Page2");
        lruCache.put("k3", "Page3");
        System.out.println("Initial 3 entries: " + lruCache.keySet());

        // Access "k1" -> moves "k1" to the tail (most recently used)
        lruCache.get("k1");
        System.out.println("After accessing k1 (k1 moved to most-recent): " + lruCache.keySet());

        // Insert "k4" -> exceeds capacity 3, evicts eldest ("k2")!
        lruCache.put("k4", "Page4");
        System.out.println("After inserting k4 (k2 was evicted): " + lruCache.keySet());
    }

    static void testIdentityHashMap() {
        Map<String, String> standardMap = new HashMap<>();
        Map<String, String> identityMap = new IdentityHashMap<>();

        String key1 = new String("dupKey");
        String key2 = new String("dupKey");

        System.out.println("key1.equals(key2): " + key1.equals(key2));
        System.out.println("key1 == key2:      " + (key1 == key2));

        standardMap.put(key1, "Val1");
        standardMap.put(key2, "Val2"); // Overwrites because equals() is true!

        identityMap.put(key1, "Val1");
        identityMap.put(key2, "Val2"); // Preserves both because key1 != key2!

        System.out.println("HashMap size:         " + standardMap.size() + " -> " + standardMap);
        System.out.println("IdentityHashMap size: " + identityMap.size() + " -> " + identityMap);
    }

    static void testWeakHashMap() throws InterruptedException {
        Map<Object, String> weakMap = new WeakHashMap<>();

        Object strongKey1 = new Object();
        Object transientKey2 = new Object();

        weakMap.put(strongKey1, "Retained Value");
        weakMap.put(transientKey2, "Transient Value");

        System.out.println("WeakHashMap size before GC: " + weakMap.size());

        // Clear strong reference to transientKey2
        transientKey2 = null;

        // Suggest GC
        System.gc();
        Thread.sleep(100);

        // Accessing the map triggers expungeStaleEntries()
        System.out.println("WeakHashMap size after GC (transient key collected): " + weakMap.size());
        System.out.println("Remaining keys: " + weakMap.keySet());
    }

    static void testConcurrentHashMap() {
        Map<String, Integer> wordCounts = new ConcurrentHashMap<>();

        // Atomic merge: thread-safe word counter
        String[] words = {"apple", "banana", "apple", "cherry", "apple", "banana"};
        for (String w : words) {
            wordCounts.merge(w, 1, Integer::sum);
        }
        System.out.println("Word counts via atomic merge: " + wordCounts);

        // Atomic computeIfAbsent
        wordCounts.computeIfAbsent("date", k -> 100);
        System.out.println("After computeIfAbsent('date'): " + wordCounts);
    }
}
