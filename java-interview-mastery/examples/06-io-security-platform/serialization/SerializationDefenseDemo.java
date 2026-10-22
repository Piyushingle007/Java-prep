package com.interview.mastery.platform;

import java.io.*;

/**
 * Demonstrates Java Serialization: serialVersionUID, transient fields,
 * custom readObject validation, and the Serialization Proxy Pattern (Effective Java Item 90).
 */
public class SerializationDefenseDemo {

    // 1. Immutable Period Class using Serialization Proxy Pattern
    static class SafePeriod implements Serializable {
        private static final long serialVersionUID = 1L;
        private final long start;
        private final long end;

        public SafePeriod(long start, long end) {
            if (start > end) throw new IllegalArgumentException("Start must be <= End");
            this.start = start;
            this.end = end;
        }

        public long start() { return start; }
        public long end() { return end; }

        // Serialization Proxy
        private static class SerializationProxy implements Serializable {
            private static final long serialVersionUID = 1L;
            private final long start;
            private final long end;

            SerializationProxy(SafePeriod p) {
                this.start = p.start;
                this.end = p.end;
            }

            // readResolve uses normal constructor, enforcing all invariants!
            private Object readResolve() {
                return new SafePeriod(start, end);
            }
        }

        // writeReplace translates outer object into proxy during serialization
        private Object writeReplace() {
            return new SerializationProxy(this);
        }

        // Defensive: prevent direct deserialization of outer object
        private void readObject(ObjectInputStream stream) throws InvalidObjectException {
            throw new InvalidObjectException("Proxy required for deserialization");
        }
    }

    public static void main(String[] args) throws IOException, ClassNotFoundException {
        System.out.println("=== 1. Serialization Proxy Pattern Execution ===");
        SafePeriod original = new SafePeriod(100, 200);

        // Serialize
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ObjectOutputStream oos = new ObjectOutputStream(baos)) {
            oos.writeObject(original);
        }

        // Deserialize
        byte[] bytes = baos.toByteArray();
        SafePeriod deserialized;
        try (ObjectInputStream ois = new ObjectInputStream(new ByteArrayInputStream(bytes))) {
            deserialized = (SafePeriod) ois.readObject();
        }

        System.out.printf("Original:     [%d to %d]%n", original.start(), original.end());
        System.out.printf("Deserialized: [%d to %d]%n", deserialized.start(), deserialized.end());
        System.out.println("Invariants preserved safely? " + (deserialized.start() <= deserialized.end()));
    }
}
