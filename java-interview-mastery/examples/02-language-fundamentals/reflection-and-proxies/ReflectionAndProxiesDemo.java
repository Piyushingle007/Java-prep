package com.interview.mastery.reflection;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.lang.invoke.VarHandle;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;

/**
 * Demonstrates Java Reflection, Dynamic Proxies, MethodHandles, and VarHandles:
 * 1. Dynamic Proxy (java.lang.reflect.Proxy) with InvocationHandler
 * 2. Deep reflection on private members
 * 3. Modern MethodHandle invocations (java.lang.invoke)
 * 4. VarHandle atomic operations (modern Unsafe replacement)
 * 5. Performance benchmark: Direct vs MethodHandle vs Reflection
 */
public class ReflectionAndProxiesDemo {

    public static void main(String[] args) throws Throwable {
        System.out.println("=== 1. Dynamic Proxy (AOP / Interceptor Pattern) ===");
        testDynamicProxy();

        System.out.println("\n=== 2. Deep Reflection on Private Members ===");
        testPrivateReflection();

        System.out.println("\n=== 3. Modern VarHandle Atomic Operations ===");
        testVarHandle();

        System.out.println("\n=== 4. Performance Benchmark: Direct vs MethodHandle vs Reflection ===");
        benchmarkInvocation();
    }

    // --- 1. Dynamic Proxy ---

    interface PaymentService {
        String processPayment(String orderId, double amount);
    }

    static class RealPaymentService implements PaymentService {
        @Override
        public String processPayment(String orderId, double amount) {
            return "SUCCESS: Charged $" + amount + " for order " + orderId;
        }
    }

    static void testDynamicProxy() {
        PaymentService realService = new RealPaymentService();

        // Wrap with JDK dynamic proxy
        PaymentService proxyInstance = (PaymentService) Proxy.newProxyInstance(
                PaymentService.class.getClassLoader(),
                new Class<?>[]{PaymentService.class},
                new TimingInvocationHandler(realService)
        );

        System.out.println("Proxy class name: " + proxyInstance.getClass().getName());
        String result = proxyInstance.processPayment("ORD-10023", 249.99);
        System.out.println("Client received: " + result);
    }

    static class TimingInvocationHandler implements InvocationHandler {
        private final Object target;

        TimingInvocationHandler(Object target) {
            this.target = target;
        }

        @Override
        public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            long start = System.nanoTime();
            System.out.println("[PROXY LOG] Intercepted method: " + method.getName());
            Object result = method.invoke(target, args);
            long elapsed = System.nanoTime() - start;
            System.out.printf("[PROXY LOG] Method executed in %d ns%n", elapsed);
            return result;
        }
    }

    // --- 2. Deep Reflection ---

    static class SecretVault {
        private final String secretKey = "super-secret-passcode-99";

        private String revealSecret(String requestor) {
            return "Access granted to " + requestor + ": " + secretKey;
        }
    }

    static void testPrivateReflection() throws Exception {
        SecretVault vault = new SecretVault();
        Class<?> clazz = vault.getClass();

        // Inspect and read private field
        Field field = clazz.getDeclaredField("secretKey");
        field.setAccessible(true);
        System.out.println("Read private field: " + field.get(vault));

        // Invoke private method
        Method method = clazz.getDeclaredMethod("revealSecret", String.class);
        method.setAccessible(true);
        Object output = method.invoke(vault, "AuditInspector");
        System.out.println("Invoked private method: " + output);
    }

    // --- 3. VarHandle Atomic Operations ---

    static class Counter {
        volatile int count = 0;
    }

    private static final VarHandle COUNT_HANDLE;
    static {
        try {
            MethodHandles.Lookup lookup = MethodHandles.lookup();
            COUNT_HANDLE = lookup.findVarHandle(Counter.class, "count", int.class);
        } catch (ReflectiveOperationException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    static void testVarHandle() {
        Counter counter = new Counter();

        // Atomic compare-and-set
        boolean success = COUNT_HANDLE.compareAndSet(counter, 0, 10);
        System.out.println("CAS (0 -> 10) success: " + success + ", new value: " + counter.count);

        // Atomic get-and-add
        int previous = (int) COUNT_HANDLE.getAndAdd(counter, 5);
        System.out.println("Atomic getAndAdd(+5): previous=" + previous + ", current=" + counter.count);
    }

    // --- 4. Performance Benchmark ---

    static class TargetWorker {
        public int compute(int x) {
            return x * 2;
        }
    }

    static void benchmarkInvocation() throws Throwable {
        TargetWorker worker = new TargetWorker();
        int iterations = 10_000_000;

        // Reflection setup
        Method reflectMethod = TargetWorker.class.getMethod("compute", int.class);

        // MethodHandle setup
        MethodHandles.Lookup lookup = MethodHandles.lookup();
        MethodHandle methodHandle = lookup.findVirtual(TargetWorker.class, "compute",
                MethodType.methodType(int.class, int.class));

        // Warmup
        for (int i = 0; i < 50_000; i++) {
            worker.compute(i);
            reflectMethod.invoke(worker, i);
            int ignored = (int) methodHandle.invokeExact(worker, i);
        }

        // 1. Direct call
        long startDirect = System.nanoTime();
        int sumDirect = 0;
        for (int i = 0; i < iterations; i++) {
            sumDirect += worker.compute(i);
        }
        long durationDirect = System.nanoTime() - startDirect;

        // 2. MethodHandle invokeExact
        long startMH = System.nanoTime();
        int sumMH = 0;
        for (int i = 0; i < iterations; i++) {
            sumMH += (int) methodHandle.invokeExact(worker, i);
        }
        long durationMH = System.nanoTime() - startMH;

        // 3. Reflection Method.invoke
        long startReflect = System.nanoTime();
        int sumReflect = 0;
        for (int i = 0; i < iterations; i++) {
            sumReflect += (int) reflectMethod.invoke(worker, i);
        }
        long durationReflect = System.nanoTime() - startReflect;

        System.out.printf("1. Direct Invocation:       %6.2f ms (baseline)%n", durationDirect / 1_000_000.0);
        System.out.printf("2. MethodHandle (exact):    %6.2f ms (%.1fx direct)%n",
                durationMH / 1_000_000.0, (double) durationMH / durationDirect);
        System.out.printf("3. Reflection invoke:       %6.2f ms (%.1fx direct)%n",
                durationReflect / 1_000_000.0, (double) durationReflect / durationDirect);

        // Prevent dead code elimination
        if (sumDirect != sumMH || sumDirect != sumReflect) {
            throw new AssertionError("Mismatch in results!");
        }
    }
}
