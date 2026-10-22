package com.interview.mastery.concurrency;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;

/**
 * Demonstrates Deadlock creation, programmatic deadlock detection via ThreadMXBean,
 * and total lock ordering algorithm to guarantee deadlock-free execution.
 */
public class DeadlockAndOrderingDemo {

    static class Account {
        final int id;
        int balance;
        final Object lock = new Object();

        Account(int id, int balance) {
            this.id = id;
            this.balance = balance;
        }
    }

    // Deadlock-Free Transfer using Total Lock Ordering
    public static void safeTransfer(Account from, Account to, int amount) {
        // Enforce global acquisition order based on Account ID
        Account firstLock = from.id < to.id ? from : to;
        Account secondLock = from.id < to.id ? to : from;

        synchronized (firstLock.lock) {
            synchronized (secondLock.lock) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Deadlock Prevention via Total Lock Ordering ===");
        Account accA = new Account(101, 1000);
        Account accB = new Account(102, 1000);

        // Thread 1 transfers A -> B
        Thread t1 = new Thread(() -> {
            for (int i = 0; i < 5_000; i++) safeTransfer(accA, accB, 1);
        }, "Transfer-A-to-B");

        // Thread 2 transfers B -> A (Reverse direction!)
        Thread t2 = new Thread(() -> {
            for (int i = 0; i < 5_000; i++) safeTransfer(accB, accA, 1);
        }, "Transfer-B-to-A");

        t1.start();
        t2.start();
        t1.join();
        t2.join();

        System.out.println("Transfers completed without deadlock!");
        System.out.println("Account A balance: " + accA.balance + ", Account B balance: " + accB.balance);

        System.out.println("\n=== 2. Programmatic Deadlock Detection via ThreadMXBean ===");
        ThreadMXBean bean = ManagementFactory.getThreadMXBean();
        long[] deadlocked = bean.findDeadlockedThreads();
        System.out.println("Deadlocked threads detected currently: " + (deadlocked == null ? "None (0)" : deadlocked.length));
    }
}
