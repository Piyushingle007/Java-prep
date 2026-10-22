package com.interview.mastery.collections;

import java.util.*;
import java.util.function.Consumer;
import java.util.stream.StreamSupport;

/**
 * Demonstrates Custom Collections & Key Design:
 * 1. Custom bounded Circular Ring Buffer (RingBuffer<T>)
 * 2. Immutable Composite Cache Key with cached hashCode
 * 3. Custom Spliterator for parallel range partitioning
 */
public class CustomCollectionsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Custom Circular Ring Buffer ===");
        testRingBuffer();

        System.out.println("\n=== 2. High-Performance Composite Cache Key ===");
        testCompositeCacheKey();

        System.out.println("\n=== 3. Custom Spliterator (Parallel Stream) ===");
        testCustomSpliterator();
    }

    static void testRingBuffer() {
        RingBuffer<String> buffer = new RingBuffer<>(4);

        buffer.offer("Msg1");
        buffer.offer("Msg2");
        buffer.offer("Msg3");
        buffer.offer("Msg4");

        System.out.println("Polled 1: " + buffer.poll()); // Msg1
        System.out.println("Polled 2: " + buffer.poll()); // Msg2

        // Wrap around circular array
        buffer.offer("Msg5");
        buffer.offer("Msg6");

        System.out.print("Remaining buffer drained: ");
        while (!buffer.isEmpty()) {
            System.out.print(buffer.poll() + " ");
        }
        System.out.println();
    }

    static void testCompositeCacheKey() {
        Map<TenantUserKey, String> sessionStore = new HashMap<>();

        TenantUserKey key1 = new TenantUserKey("Tenant-Finance", 4001L);
        TenantUserKey key2 = new TenantUserKey("Tenant-Finance", 4001L);

        sessionStore.put(key1, "SESSION_TOKEN_ACTIVE_9981");

        System.out.println("key1.equals(key2): " + key1.equals(key2));
        System.out.println("Cached hashCode:   " + key1.hashCode());
        System.out.println("Retrieved session: " + sessionStore.get(key2));
    }

    static void testCustomSpliterator() {
        // Parallel stream over custom range spliterator
        RangeSpliterator range = new RangeSpliterator(1, 100);
        long sum = StreamSupport.stream(range, true) // true = parallel
                .mapToLong(i -> i)
                .sum();

        System.out.println("Sum of range 1..100 via custom parallel spliterator: " + sum);
        System.out.println("Verified expected sum: " + ((100 * 101) / 2));
    }

    // --- 1. Custom Circular Ring Buffer ---
    static class RingBuffer<T> {
        private final Object[] buffer;
        private final int capacity;
        private int head = 0;
        private int tail = 0;
        private int count = 0;

        public RingBuffer(int capacity) {
            if (capacity <= 0) throw new IllegalArgumentException("Capacity must be > 0");
            this.capacity = capacity;
            this.buffer = new Object[capacity];
        }

        public synchronized boolean offer(T item) {
            Objects.requireNonNull(item);
            if (count == capacity) {
                return false; // Buffer full
            }
            buffer[tail] = item;
            tail = (tail + 1) % capacity;
            count++;
            return true;
        }

        @SuppressWarnings("unchecked")
        public synchronized T poll() {
            if (count == 0) return null;
            T item = (T) buffer[head];
            buffer[head] = null; // Prevent memory leak
            head = (head + 1) % capacity;
            count--;
            return item;
        }

        public synchronized boolean isEmpty() { return count == 0; }
        public synchronized int size() { return count; }
    }

    // --- 2. Composite Cache Key with Cached HashCode ---
    static final class TenantUserKey {
        private final String tenantId;
        private final long userId;
        private final int hash; // Precomputed/cached hash code

        public TenantUserKey(String tenantId, long userId) {
            this.tenantId = Objects.requireNonNull(tenantId);
            this.userId = userId;
            // Precompute hash on construction: key is strictly immutable!
            int h = tenantId.hashCode();
            h = 31 * h + Long.hashCode(userId);
            this.hash = h;
        }

        @Override
        public int hashCode() {
            return hash; // Instant lookup: zero computation!
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (o instanceof TenantUserKey other) {
                // Quick reject on hash inequality
                if (this.hash != other.hash) return false;
                return this.userId == other.userId && this.tenantId.equals(other.tenantId);
            }
            return false;
        }
    }

    // --- 3. Custom Range Spliterator ---
    static class RangeSpliterator implements Spliterator<Integer> {
        private int current;
        private final int end;

        public RangeSpliterator(int start, int end) {
            this.current = start;
            this.end = end;
        }

        @Override
        public boolean tryAdvance(Consumer<? super Integer> action) {
            if (current <= end) {
                action.accept(current++);
                return true;
            }
            return false;
        }

        @Override
        public Spliterator<Integer> trySplit() {
            int remaining = end - current + 1;
            if (remaining < 10) return null; // Don't split small chunks
            int mid = current + (remaining / 2);
            RangeSpliterator prefix = new RangeSpliterator(current, mid - 1);
            this.current = mid;
            return prefix;
        }

        @Override
        public long estimateSize() {
            return Math.max(0, end - current + 1);
        }

        @Override
        public int characteristics() {
            return ORDERED | SIZED | SUBSIZED | IMMUTABLE | NONNULL;
        }
    }
}
