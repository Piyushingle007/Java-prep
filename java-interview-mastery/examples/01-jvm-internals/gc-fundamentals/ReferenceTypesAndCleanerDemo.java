package com.interview.mastery.gc;

import java.lang.ref.Cleaner;
import java.lang.ref.PhantomReference;
import java.lang.ref.ReferenceQueue;
import java.lang.ref.SoftReference;
import java.lang.ref.WeakReference;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Demonstrates:
 * 1. Java Reference Types: Strong, Soft, Weak, Phantom.
 * 2. ReferenceQueue integration with PhantomReference.
 * 3. Modern resource cleanup using java.lang.ref.Cleaner (the replacement for finalize).
 */
public final class ReferenceTypesAndCleanerDemo {

    private static final Cleaner CLEANER = Cleaner.create();

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. WeakReference Behavior ===");
        demonstrateWeakReference();

        System.out.println("\n=== 2. SoftReference Behavior ===");
        demonstrateSoftReference();

        System.out.println("\n=== 3. PhantomReference & ReferenceQueue ===");
        demonstratePhantomReference();

        System.out.println("\n=== 4. Modern java.lang.ref.Cleaner Demonstration ===");
        demonstrateCleaner();
    }

    private static void demonstrateWeakReference() {
        Object payload = new Object();
        WeakReference<Object> weakRef = new WeakReference<>(payload);

        System.out.println("Before nulling strong reference: " + weakRef.get());
        payload = null; // Clear strong reference

        System.gc(); // Request GC cycle
        System.out.println("After System.gc(): " + weakRef.get() + " (null indicates reclaimed)");
    }

    private static void demonstrateSoftReference() {
        Object payload = new Object();
        SoftReference<Object> softRef = new SoftReference<>(payload);

        System.out.println("Before nulling strong reference: " + softRef.get());
        payload = null;

        System.gc();
        // Soft references survive GC as long as heap memory is abundant
        System.out.println("After System.gc() with abundant memory: " + softRef.get() +
                " (still alive because heap is not exhausted)");
    }

    private static void demonstratePhantomReference() throws InterruptedException {
        ReferenceQueue<Object> queue = new ReferenceQueue<>();
        Object payload = new Object();
        PhantomReference<Object> phantomRef = new PhantomReference<>(payload, queue);

        // phantomRef.get() ALWAYS returns null by design to prevent resurrection
        System.out.println("phantomRef.get() direct read: " + phantomRef.get());

        payload = null; // Release strong ref
        System.gc();

        // Wait briefly for GC to enqueue reference
        Thread.sleep(100);

        var enqueuedRef = queue.poll();
        System.out.println("Enqueued in ReferenceQueue after GC: " + (enqueuedRef != null));
    }

    private static void demonstrateCleaner() throws InterruptedException {
        CountDownLatch cleanedLatch = new CountDownLatch(1);

        // Scope the resource in a helper method so it becomes unreachable
        createAndDropResource(cleanedLatch);

        // Trigger GC to run the cleaning action
        System.gc();

        boolean cleaned = cleanedLatch.await(2, TimeUnit.SECONDS);
        System.out.println("Resource cleaned by Cleaner daemon: " + cleaned);
    }

    private static void createAndDropResource(CountDownLatch latch) {
        OrderResource resource = new OrderResource("Order-1001", latch);
        System.out.println("Created: " + resource);
        // resource falls out of scope here
    }

    /**
     * Managed resource implementing AutoCloseable with Cleaner.
     */
    static class OrderResource implements AutoCloseable {
        private final String orderId;
        private final Cleaner.Cleanable cleanable;

        public OrderResource(String orderId, CountDownLatch latch) {
            this.orderId = orderId;
            // The CleaningAction MUST NOT hold a reference to the outer OrderResource instance!
            // Doing so creates a circular reference and prevents GC.
            this.cleanable = CLEANER.register(this, new CleaningAction(orderId, latch));
        }

        @Override
        public void close() {
            cleanable.clean();
        }

        @Override
        public String toString() {
            return "OrderResource[" + orderId + "]";
        }

        /**
         * Static inner class: holds NO reference to the outer instance.
         */
        static class CleaningAction implements Runnable {
            private final String id;
            private final CountDownLatch latch;

            public CleaningAction(String id, CountDownLatch latch) {
                this.id = id;
                this.latch = latch;
            }

            @Override
            public void run() {
                System.out.println("CleaningAction: Releasing native resources for " + id);
                latch.countDown();
            }
        }
    }
}
