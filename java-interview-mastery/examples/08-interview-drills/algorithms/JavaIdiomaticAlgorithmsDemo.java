package com.interview.mastery.drills;

import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Demonstrates Core Java Data Structures and Algorithms in idiomatic style:
 * 1. Monotonic Stack (Next Greater Element) using ArrayDeque.
 * 2. Sliding Window (Longest Substring Without Repeating Characters).
 * 3. Top-K Frequent Elements using Min-Heap PriorityQueue.
 * 4. Trie (Prefix Tree) implementation.
 */
public class JavaIdiomaticAlgorithmsDemo {

    // 1. Monotonic Stack: Next Greater Element in O(N)
    public static int[] nextGreaterElement(int[] nums) {
        int n = nums.length;
        int[] result = new int[n];
        Arrays.fill(result, -1);
        Deque<Integer> stack = new ArrayDeque<>(); // Store indices, avoid boxing

        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] < nums[i]) {
                int prevIndex = stack.pop();
                result[prevIndex] = nums[i];
            }
            stack.push(i);
        }
        return result;
    }

    // 2. Sliding Window: Longest Substring Without Repeating Characters in O(N)
    public static int lengthOfLongestSubstring(String s) {
        Map<Character, Integer> charMap = new HashMap<>();
        int maxLength = 0;
        int left = 0;

        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (charMap.containsKey(c)) {
                // Move left pointer forward past previous occurrence
                left = Math.max(left, charMap.get(c) + 1);
            }
            charMap.put(c, right);
            maxLength = Math.max(maxLength, right - left + 1);
        }
        return maxLength;
    }

    // 3. Top-K Frequent Elements using Min-Heap PriorityQueue in O(N log K)
    public static int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> countMap = new HashMap<>();
        for (int num : nums) {
            countMap.put(num, countMap.getOrDefault(num, 0) + 1);
        }

        // Min-heap ordered by frequency
        PriorityQueue<Map.Entry<Integer, Integer>> minHeap =
                new PriorityQueue<>(Map.Entry.comparingByValue());

        for (Map.Entry<Integer, Integer> entry : countMap.entrySet()) {
            minHeap.offer(entry);
            if (minHeap.size() > k) {
                minHeap.poll(); // Evict smallest frequency
            }
        }

        int[] result = new int[k];
        for (int i = 0; i < k; i++) {
            result[i] = minHeap.poll().getKey();
        }
        return result;
    }

    // 4. Idiomatic Prefix Trie
    public static class Trie {
        private static class TrieNode {
            final TrieNode[] children = new TrieNode[26];
            boolean isWordEnd;
        }

        private final TrieNode root = new TrieNode();

        public void insert(String word) {
            TrieNode curr = root;
            for (char c : word.toCharArray()) {
                int idx = c - 'a';
                if (curr.children[idx] == null) {
                    curr.children[idx] = new TrieNode();
                }
                curr = curr.children[idx];
            }
            curr.isWordEnd = true;
        }

        public boolean startsWith(String prefix) {
            TrieNode curr = root;
            for (char c : prefix.toCharArray()) {
                int idx = c - 'a';
                if (curr.children[idx] == null) return false;
                curr = curr.children[idx];
            }
            return true;
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Monotonic Stack (Next Greater Element) ===");
        int[] input = {2, 1, 2, 4, 3};
        int[] nge = nextGreaterElement(input);
        System.out.println("Input: " + Arrays.toString(input));
        System.out.println("Next Greater: " + Arrays.toString(nge));

        System.out.println("\n=== 2. Sliding Window (Longest Unique Substring) ===");
        String s = "abcabcbb";
        System.out.println("Input: \"" + s + "\" -> Longest Unique Length: " + lengthOfLongestSubstring(s));

        System.out.println("\n=== 3. Top-K Frequent Elements (Min-Heap) ===");
        int[] freqInput = {1, 1, 1, 2, 2, 3, 4, 4, 4, 4};
        int[] top2 = topKFrequent(freqInput, 2);
        System.out.println("Input: " + Arrays.toString(freqInput) + " -> Top 2: " + Arrays.toString(top2));

        System.out.println("\n=== 4. Idiomatic Trie Prefix Search ===");
        Trie trie = new Trie();
        trie.insert("concurrency");
        trie.insert("concurrent");
        trie.insert("collection");
        System.out.println("Trie startsWith 'concur': " + trie.startsWith("concur"));
        System.out.println("Trie startsWith 'col': " + trie.startsWith("col"));
        System.out.println("Trie startsWith 'jvm': " + trie.startsWith("jvm"));
    }
}
