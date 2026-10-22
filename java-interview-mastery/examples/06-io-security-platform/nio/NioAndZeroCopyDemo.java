package com.interview.mastery.platform;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.MappedByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/**
 * Demonstrates Java NIO: ByteBuffer buffer flip/compact mechanics,
 * Zero-Copy file transfer using FileChannel.transferTo, and MappedByteBuffer.
 */
public class NioAndZeroCopyDemo {

    public static void main(String[] args) throws IOException {
        System.out.println("=== 1. ByteBuffer Flip, Read, and Compact Lifecycle ===");
        ByteBuffer buffer = ByteBuffer.allocate(16);
        System.out.printf("Init: position=%d, limit=%d, capacity=%d%n",
                buffer.position(), buffer.limit(), buffer.capacity());

        // Put 4 bytes: [A, B, C, D]
        buffer.put((byte) 'A').put((byte) 'B').put((byte) 'C').put((byte) 'D');
        System.out.printf("After put: position=%d, limit=%d%n", buffer.position(), buffer.limit());

        // flip() switches buffer from writing mode to reading mode
        buffer.flip();
        System.out.printf("After flip: position=%d, limit=%d (Ready for reading)%n",
                buffer.position(), buffer.limit());

        System.out.print("Read 2 bytes: ");
        System.out.print((char) buffer.get());
        System.out.print((char) buffer.get());
        System.out.println();
        System.out.printf("After read 2: position=%d, limit=%d%n", buffer.position(), buffer.limit());

        // compact() copies unread bytes [C, D] to the beginning and switches to writing mode
        buffer.compact();
        System.out.printf("After compact: position=%d, limit=%d (2 bytes preserved)%n",
                buffer.position(), buffer.limit());

        System.out.println("\n=== 2. Zero-Copy Transfer using FileChannel.transferTo() ===");
        Path sourcePath = Files.createTempFile("nio-source-", ".tmp");
        Path destPath = Files.createTempFile("nio-dest-", ".tmp");

        // Write 1 MB of test data
        byte[] payload = "High-Performance Zero-Copy Data Block\n".getBytes();
        Files.write(sourcePath, payload);

        try (FileChannel srcChannel = FileChannel.open(sourcePath, StandardOpenOption.READ);
             FileChannel destChannel = FileChannel.open(destPath, StandardOpenOption.CREATE, StandardOpenOption.WRITE)) {

            long count = srcChannel.size();
            // Zero-copy transfer: delegates to Linux sendfile() / macOS sendfile() syscall
            // Eliminates user-space memory buffer copying and kernel context switches!
            long transferred = srcChannel.transferTo(0, count, destChannel);
            System.out.printf("Zero-copy transferred %d bytes directly via OS kernel!%n", transferred);
        }

        System.out.println("\n=== 3. Memory-Mapped File (MappedByteBuffer) ===");
        Path mapPath = Files.createTempFile("mmap-", ".tmp");
        try (FileChannel mmapChannel = FileChannel.open(mapPath,
                StandardOpenOption.READ, StandardOpenOption.WRITE)) {
            // Map 64 bytes of file directly into virtual address space
            mmapChannel.write(ByteBuffer.wrap(new byte[64]));
            MappedByteBuffer mappedBuffer = mmapChannel.map(FileChannel.MapMode.READ_WRITE, 0, 64);
            mappedBuffer.put(0, (byte) 'M');
            mappedBuffer.put(1, (byte) 'M');
            mappedBuffer.put(2, (byte) 'A');
            mappedBuffer.put(3, (byte) 'P');
            System.out.println("Written to memory-mapped buffer: " + (char) mappedBuffer.get(0)
                    + (char) mappedBuffer.get(1) + (char) mappedBuffer.get(2) + (char) mappedBuffer.get(3));
        }

        // Clean up temp files
        Files.deleteIfExists(sourcePath);
        Files.deleteIfExists(destPath);
        Files.deleteIfExists(mapPath);
    }
}
