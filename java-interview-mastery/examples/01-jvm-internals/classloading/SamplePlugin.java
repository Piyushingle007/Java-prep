package com.interview.mastery.classloading;

/**
 * A sample class used to verify custom classloader isolation.
 */
public class SamplePlugin {
    private final String version = "1.0.0";

    @Override
    public String toString() {
        return "SamplePlugin[version=" + version + ", loader=" + getClass().getClassLoader() + "]";
    }
}
