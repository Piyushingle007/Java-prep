package com.interview.mastery.concurrency;

import java.util.concurrent.*;

/**
 * Demonstrates CompletableFuture asynchronous composition, thread pool isolation,
 * thenApply vs thenCompose vs thenCombine, exception recovery, and timeout defaults.
 */
public class CompletableFutureDemo {

    public static void main(String[] args) throws ExecutionException, InterruptedException {
        // Dedicated custom thread pool for async I/O isolation
        ExecutorService ioPool = Executors.newFixedThreadPool(2, r -> new Thread(r, "AsyncIOPool"));

        System.out.println("=== 1. thenApply vs thenCompose vs thenCombine ===");
        // Step A: Fetch user profile asynchronously
        CompletableFuture<String> userFuture = CompletableFuture.supplyAsync(() -> {
            System.out.println("Fetching user on: " + Thread.currentThread().getName());
            return "User-42";
        }, ioPool);

        // thenApply: synchronous mapping function (T -> U)
        CompletableFuture<String> upperUserFuture = userFuture.thenApply(String::toUpperCase);
        System.out.println("Result of thenApply: " + upperUserFuture.get());

        // thenCompose: monadic flatMap returning another CompletableFuture (T -> CompletableFuture<U>)
        CompletableFuture<String> composedFuture = userFuture.thenCompose(user ->
                CompletableFuture.supplyAsync(() -> {
                    System.out.println("Fetching preferences for " + user + " on: " + Thread.currentThread().getName());
                    return "DarkMode=ON";
                }, ioPool)
        );
        System.out.println("Result of thenCompose: " + composedFuture.get());

        // thenCombine: runs two independent futures concurrently and merges their results
        CompletableFuture<Double> priceFuture = CompletableFuture.supplyAsync(() -> 100.0, ioPool);
        CompletableFuture<Double> discountFuture = CompletableFuture.supplyAsync(() -> 0.15, ioPool);

        CompletableFuture<Double> finalPriceFuture = priceFuture.thenCombine(discountFuture, (price, discount) -> price * (1.0 - discount));
        System.out.println("Result of thenCombine (Final Price): $" + finalPriceFuture.get());

        System.out.println("\n=== 2. Exception Handling with exceptionally & handle ===");
        CompletableFuture<String> failingFuture = CompletableFuture.supplyAsync(() -> {
            if (true) throw new RuntimeException("Database Connection Timeout");
            return "Success";
        }, ioPool).exceptionally(ex -> {
            System.out.println("Recovered from error: " + ex.getMessage());
            return "Fallback-Default-Data";
        });
        System.out.println("Result after exceptionally fallback: " + failingFuture.get());

        System.out.println("\n=== 3. Java 9+ Timeout Handling (completeOnTimeout) ===");
        CompletableFuture<String> slowService = CompletableFuture.supplyAsync(() -> {
            try {
                Thread.sleep(500); // Exceeds timeout
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return "Slow Response";
        }, ioPool).completeOnTimeout("Fast-Cached-Fallback", 100, TimeUnit.MILLISECONDS);

        System.out.println("Result of completeOnTimeout: " + slowService.get());

        ioPool.shutdown();
    }
}
