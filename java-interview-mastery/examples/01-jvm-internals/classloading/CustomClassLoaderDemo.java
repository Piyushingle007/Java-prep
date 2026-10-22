package com.interview.mastery.classloading;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Demonstrates:
 * 1. How to write a Custom ClassLoader overriding findClass().
 * 2. Class Identity: Same bytecode loaded by two different classloaders creates
 *    two distinct Class objects in JVM memory, causing ClassCastException.
 * 3. ClassNotFoundException vs NoClassDefFoundError triggers.
 */
public final class CustomClassLoaderDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 2. Custom ClassLoader & Class Identity ===");

        CustomDiskClassLoader loader1 = new CustomDiskClassLoader();
        CustomDiskClassLoader loader2 = new CustomDiskClassLoader();

        String targetClassName = "com.interview.mastery.classloading.SamplePlugin";

        // Load through Loader 1
        Class<?> classFromLoader1 = loader1.loadClass(targetClassName);
        // Load through Loader 2
        Class<?> classFromLoader2 = loader2.loadClass(targetClassName);

        System.out.println("Class 1 Loader: " + classFromLoader1.getClassLoader());
        System.out.println("Class 2 Loader: " + classFromLoader2.getClassLoader());

        // Are the two Class<?> instances equal?
        boolean areClassesEqual = (classFromLoader1 == classFromLoader2);
        System.out.println("classFromLoader1 == classFromLoader2: " + areClassesEqual);

        // Instantiate objects
        Object instance1 = classFromLoader1.getDeclaredConstructor().newInstance();
        System.out.println("Instance 1 created: " + instance1);

        // Verify ClassCastException across different loaders
        try {
            // Trying to cast instance1 (from loader1) to a type cast from loader2
            classFromLoader2.cast(instance1);
            System.out.println("Cast succeeded!");
        } catch (ClassCastException cce) {
            System.out.println("Caught Expected ClassCastException: " + cce.getMessage());
        }

        System.out.println("\n=== 3. ClassNotFoundException vs NoClassDefFoundError ===");
        demonstrateClassNotFound();
        demonstrateNoClassDefFound();
    }

    private static void demonstrateClassNotFound() {
        try {
            Class.forName("com.interview.nonexistent.FakeService");
        } catch (ClassNotFoundException e) {
            System.out.println("Caught ClassNotFoundException (dynamic lookup failed): " + e);
        }
    }

    private static void demonstrateNoClassDefFound() {
        try {
            // First attempt to initialize BadInitClass fails inside static initializer
            BadInitClass.execute();
        } catch (Throwable t) {
            System.out.println("First call threw: " + t.getClass().getSimpleName() + ": " + t.getMessage());
        }

        try {
            // Second attempt throws NoClassDefFoundError because initialization previously failed
            BadInitClass.execute();
        } catch (NoClassDefFoundError ncdfe) {
            System.out.println("Second call threw NoClassDefFoundError: " + ncdfe.getMessage());
        }
    }

    static class BadInitClass {
        static {
            // Simulate an unhandled exception during class initialization phase
            if (true) {
                throw new RuntimeException("Static init catastrophic failure!");
            }
        }

        public static void execute() {
            System.out.println("Executing BadInitClass");
        }
    }

    /**
     * Custom class loader that reads class bytecode directly from the classpath
     * to simulate custom isolation without delegating to parent for the target class.
     */
    static class CustomDiskClassLoader extends ClassLoader {
        @Override
        public Class<?> loadClass(String name) throws ClassNotFoundException {
            // Break parent delegation ONLY for our custom plugin package
            if (name.startsWith("com.interview.mastery.classloading.SamplePlugin")) {
                return findClass(name);
            }
            return super.loadClass(name);
        }

        @Override
        protected Class<?> findClass(String name) throws ClassNotFoundException {
            String path = name.replace('.', '/') + ".class";
            try (InputStream is = getClass().getClassLoader().getResourceAsStream(path)) {
                if (is == null) {
                    throw new ClassNotFoundException("Could not find bytecode: " + path);
                }
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                byte[] buffer = new byte[1024];
                int bytesRead;
                while ((bytesRead = is.read(buffer)) != -1) {
                    baos.write(buffer, 0, bytesRead);
                }
                byte[] byteCode = baos.toByteArray();
                return defineClass(name, byteCode, 0, byteCode.length);
            } catch (IOException e) {
                throw new ClassNotFoundException("Failed reading class: " + name, e);
            }
        }
    }
}
