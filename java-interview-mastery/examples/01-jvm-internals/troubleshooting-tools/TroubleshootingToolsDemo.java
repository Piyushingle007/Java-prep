package com.interview.mastery.tools;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadInfo;
import java.lang.management.ThreadMXBean;
import java.util.concurrent.CountDownLatch;

/**
 * Demonstrates:
 * 1. Programmatic Deadlock Detection using ThreadMXBean (simulating what jstack does).
 * 2. Printing OS thread ID and thread state for high-CPU and hang troubleshooting.
 * 3. Step-by-step diagnostic commands for jcmd, jstack, jstat, and jmap.
 */
public final class TroubleshootingToolsDemo {

    private static final Object LOCK_A = new Object();
    private static final Object LOCK_B = new Object();

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. Current Process Diagnostic Info ===");
        long pid = ProcessHandle.current().pid();
        System.out.println("Process ID (PID)             : " + pid);
        System.out.println("Diagnostic command (Thread)  : jstack " + pid);
        System.out.println("Diagnostic command (Heap)    : jmap -dump:live,format=b,file=heap.hprof " + pid);
        System.out.println("Diagnostic command (Swiss)   : jcmd " + pid + " Thread.print");

        System.out.println("\n=== 2. Simulating Deadlock for Forensics ===");
        CountDownLatch readyLatch = new CountDownLatch(2);

        Thread thread1 = new Thread(() -> {
            synchronized (LOCK_A) {
                readyLatch.countDown();
                try {
                    Thread.sleep(50);
                } catch (InterruptedException ignored) {}
                synchronized (LOCK_B) {
                    System.out.println("Thread 1 acquired LOCK_B");
                }
            }
        }, "Worker-Deadlock-1");

        Thread thread2 = new Thread(() -> {
            synchronized (LOCK_B) {
                readyLatch.countDown();
                try {
                    Thread.sleep(50);
                } catch (InterruptedException ignored) {}
                synchronized (LOCK_A) {
                    System.out.println("Thread 2 acquired LOCK_A");
                }
            }
        }, "Worker-Deadlock-2");

        thread1.start();
        thread2.start();

        readyLatch.await();
        Thread.sleep(200); // Allow deadlock to stabilize

        // Programmatically run the JVM Deadlock Detector (same engine as jstack)
        ThreadMXBean threadMXBean = ManagementFactory.getThreadMXBean();
        long[] deadlockedThreads = threadMXBean.findDeadlockedThreads();

        if (deadlockedThreads != null && deadlockedThreads.length > 0) {
            System.out.println("Deadlock Detected! Deadlocked Thread IDs: " + deadlockedThreads.length);
            ThreadInfo[] infos = threadMXBean.getThreadInfo(deadlockedThreads);
            for (ThreadInfo info : infos) {
                System.out.printf("  - Thread '%s' (State: %s) waiting on lock '%s' held by '%s'%n",
                        info.getThreadName(),
                        info.getThreadState(),
                        info.getLockInfo(),
                        info.getLockOwnerName());
            }
        }

        System.out.println("\n=== 3. High CPU Thread Troubleshooting Formula ===");
        System.out.println("1. Find top thread LWP in Linux  : top -H -p " + pid);
        System.out.println("2. Convert thread ID to Hex      : printf '0x%x\\n' <tid>");
        System.out.println("3. Grep jstack output for nid    : jstack " + pid + " | grep -A 20 'nid=0x...'");

        // Terminate cleanly for test harness
        System.exit(0);
    }
}
