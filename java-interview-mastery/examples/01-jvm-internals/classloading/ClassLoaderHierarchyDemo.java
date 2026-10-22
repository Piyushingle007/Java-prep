package com.interview.mastery.classloading;

import java.sql.Driver;

/**
 * Demonstrates the built-in ClassLoader hierarchy, parent delegation,
 * and the difference between Bootstrap, Platform, and Application loaders.
 */
public final class ClassLoaderHierarchyDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. ClassLoader Hierarchy Inspection ===");

        // Application (System) ClassLoader loads our application classes
        ClassLoader appClassLoader = ClassLoaderHierarchyDemo.class.getClassLoader();
        System.out.println("App ClassLoader: " + appClassLoader);

        // Platform (formerly Extension) ClassLoader loads platform/SQL extensions
        ClassLoader platformClassLoader = appClassLoader.getParent();
        System.out.println("Platform ClassLoader (Parent): " + platformClassLoader);

        // Bootstrap ClassLoader (Parent of Platform) is implemented in native C++
        // Represented as null in the Java API
        ClassLoader bootstrapClassLoader = platformClassLoader.getParent();
        System.out.println("Bootstrap ClassLoader (Grandparent): " + bootstrapClassLoader);

        // Core JDK classes (java.base) are loaded by Bootstrap ClassLoader
        ClassLoader stringClassLoader = String.class.getClassLoader();
        System.out.println("String ClassLoader (Bootstrap): " + stringClassLoader);

        // Java SQL Driver interface is loaded by Platform ClassLoader
        ClassLoader driverClassLoader = Driver.class.getClassLoader();
        System.out.println("Driver ClassLoader (Platform): " + driverClassLoader);

        // Thread Context ClassLoader
        ClassLoader contextClassLoader = Thread.currentThread().getContextClassLoader();
        System.out.println("Thread Context ClassLoader: " + contextClassLoader);
    }
}
