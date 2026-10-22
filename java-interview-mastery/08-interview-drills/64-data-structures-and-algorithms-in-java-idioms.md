# 64: Data Structures and Algorithms in Idiomatic Java

## 1. Title and Metadata Block
- **Topic**: Senior-Level Data Structures and Algorithms using Idiomatic Java Collections
- **Module**: `08-interview-drills`
- **Difficulty**: Advanced / Staff
- **Estimated Study Time**: 90 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
In senior coding interviews (Amazon, Google, Uber, Meta, Microsoft), interviewers do not just look for a working $O(N)$ solution. They evaluate **how cleanly you write Java**:
1. **Avoiding Boxing/Unboxing Overhead**: Do you use raw arrays or specialized collections instead of creating millions of `Integer` objects?
2. **Correct Collection Selection**: Do you use `ArrayDeque` as a stack/queue rather than obsolete `Stack` or slow `LinkedList`?
3. **Idiomatic JDK APIs**: Do you leverage `Map.computeIfAbsent()`, `PriorityQueue` with comparator chains, and binary search idioms rather than writing 20 lines of procedural boilerplate?
4. **Edge-Case Rigor**: Do you handle integer overflow in binary search (`mid = low + (high - low) / 2`), empty collections, null keys, and off-by-one boundary conditions?

**What separates a 3-year answer from an 8-year answer:**
- **3-year candidate**: Uses `java.util.Stack` (which inherits from synchronized `Vector`). Implements custom node lists for queues. Writes nested `if (map.containsKey())` blocks.
- **8-year senior engineer**: Uses `ArrayDeque` for monotonic stacks and BFS queues (cache-locality, zero synchronization overhead). Uses `PriorityQueue` with bounded capacity for Top-K. Implements bitwise operations or `BitSet` for memory efficiency and explains time/space complexity precisely.

---

## 3. Prerequisites and Links
- [28-collections-framework-overview.md](../03-collections/28-collections-framework-overview.md) — Time complexity matrix and collection selection.
- [29-arraylist-and-linkedlist-internals.md](../03-collections/29-arraylist-and-linkedlist-internals.md) — Cache locality and array resizing.
- [30-hashmap-and-hashset-internals.md](../03-collections/30-hashmap-and-hashset-internals.md) — Bucket collisions and treeification.
- [32-priorityqueue-and-arraydeque.md](../03-collections/32-priorityqueue-and-arraydeque.md) — Binary min-heap and circular array ring buffers.

---

## 4. Key Java Idioms for Algorithm Rounds
- **Stack / LIFO**: Always `Deque<T> stack = new ArrayDeque<>()`. Call `.push()` and `.pop()`. Never `java.util.Stack`.
- **Queue / FIFO**: `Queue<T> queue = new ArrayDeque<>()`. Call `.offer()` and `.poll()`.
- **Min-Heap**: `PriorityQueue<T> minHeap = new PriorityQueue<>()`.
- **Max-Heap**: `PriorityQueue<T> maxHeap = new PriorityQueue<>(Comparator.reverseOrder())`.
- **Map Frequency Counter**: `map.merge(key, 1, Integer::sum)` or `map.put(k, map.getOrDefault(k, 0) + 1)`.
- **Binary Search Midpoint**: `int mid = low + ((high - low) >>> 1)` (unsigned bitshift prevents negative overflow).
- **Monotonic Deque (Sliding Window Optimum)**: A double-ended queue storing element indices in strictly monotonic order, providing $O(1)$ amortized sliding window min/max tracking and $O(N)$ aggregate runtime across an array.
- **PriorityQueue Removal Penalty ($O(K)$)**: The asymptotic pitfall of calling `PriorityQueue.remove(Object)`, which requires an $O(K)$ linear array scan before $O(\log K)$ sift-down, degrading naive sliding window loops into $O(N \cdot K)$ quadratic complexity.
- **Iterative vs. Recursive Traversal (-Xss Bounds)**: Replacing deep recursive DFS with an explicit heap-allocated `ArrayDeque` to prevent fatal `StackOverflowError`s when traversing graphs deeper than JVM thread stack limits ($\approx 10,000$ frames).
- **HashMap Pre-Sizing Formula**: Initializing maps via `(int) (expectedEntries / 0.75f + 1)` to eliminate multiple $O(N)$ table reallocations and rehashing GC churn during bulk data ingestion.
- **Dual-Linked LFU Eviction Architecture**: Combining a key-to-node lookup map with a frequency-to-doubly-linked-list map and a `minFreq` scalar to achieve guaranteed $O(1)$ LFU cache eviction without scanning.
- **Kahn's Topological In-Degree Pruning**: A BFS-based topological sort that iteratively dequeues and prunes nodes with in-degree 0; mathematically detects circular dependency cycles if processed node count is less than graph vertex count.

---

## 5. Algorithmic Patterns & Master Implementations

### Pattern 1: Monotonic Stack (Next Greater Element)
- **Problem**: Given an array of integers, find the next greater element for each item. If none exists, output -1.
- **Concept**: Maintain a stack of array indices where elements are strictly decreasing. When a larger element appears, pop and record answers.
- **Complexity**: $O(N)$ Time, $O(N)$ Space.

### Pattern 2: Sliding Window (Longest Substring Without Repeating Characters)
- **Problem**: Find the length of the longest substring without duplicate characters.
- **Concept**: Maintain a two-pointer window `[left, right]` and a `Map<Character, Integer>` storing the last seen index of each character. When a duplicate is seen, jump `left = Math.max(left, map.get(c) + 1)`.
- **Complexity**: $O(N)$ Time, $O(\min(N, \Sigma))$ Space.

### Pattern 3: Top-K Frequent Elements (Bounded Min-Heap)
- **Problem**: Given an integer array, return the $K$ most frequent elements.
- **Concept**: Build frequency map. Maintain a min-heap of size $K$. For each map entry, offer to heap; if size exceeds $K$, poll the minimum frequency element. The heap retains the top $K$ elements.
- **Complexity**: $O(N \log K)$ Time, $O(N)$ Space.

### Pattern 4: Trie (Prefix Tree)
- **Concept**: An $N$-ary tree where each node represents a character. Enables $O(L)$ insertion and prefix lookup, where $L$ is word length.

### Pattern 5: Monotonic Deque (Sliding Window Maximum)
- **Problem**: Find the maximum element in every contiguous sliding window of size $K$ across an array of length $N$.
- **Concept**: Maintain an `ArrayDeque<Integer>` storing array **indices** in strictly decreasing order of their corresponding values.
  1. *Out-of-Window Pruning*: Remove indices from the head (`pollFirst`) if `index <= i - k`.
  2. *Obsolescence Pruning*: Remove indices from the tail (`pollLast`) while `nums[deque.peekLast()] < nums[i]`. An older element that is smaller than the current element can never be the maximum in any future window!
  3. *Offer & Record*: Add current index $i$ to the tail. Once $i \ge k - 1$, the window maximum is guaranteed to sit at `nums[deque.peekFirst()]`.
- **Complexity**: $O(N)$ Time (every index is pushed once and popped at most once), $O(K)$ Auxiliary Space.

### Pattern 6: Kahn's Algorithm (Topological Sort & Cycle Detection)
- **Concept**: Resolves Directed Acyclic Graph (DAG) dependency orders and mathematically detects circular dependencies:
  1. Compute the **in-degree** (number of incoming edges) for every vertex in the graph.
  2. Enqueue all vertices with $\text{in-degree} == 0$ (nodes with zero prerequisites) into an `ArrayDeque`.
  3. Dequeue a vertex, append it to the sorted topological order, and decrement the in-degree of all its outbound neighbors.
  4. If any neighbor reaches an in-degree of 0, offer it to the queue.
  5. *Cycle Detection Theorem*: If the total number of dequeued vertices is strictly less than the total number of graph vertices ($|\text{Order}| < |V|$), a circular dependency cycle exists!
- **Complexity**: $O(V + E)$ Time, $O(V + E)$ Space.

### Pattern 7: $O(1)$ LFU (Least Frequently Used) Cache Architecture
- **Concept**: Combines two hash tables with doubly-linked lists to achieve genuine $O(1)$ amortized `get()`, `put()`, and eviction:
  1. `keyTable`: `Map<K, Node<K, V>>` resolving keys to node pointers in $O(1)$.
  2. `freqTable`: `Map<Integer, DoublyLinkedList<Node>>` grouping nodes by access frequency.
  3. `minFreq` scalar pointer: Tracks the lowest active frequency in the system.
  4. When an entry is accessed, it is unlinked from its current frequency list and appended to `freqTable.get(freq + 1)`. If `minFreq` list becomes empty, `minFreq++`.
  5. Eviction removes the tail (LRU) node of `freqTable.get(minFreq)` in $O(1)$ time with zero scanning!
- **Complexity**: $O(1)$ Time for all operations, $O(C)$ Space where $C$ is capacity.

---

### Architectural Diagram: Sliding Window Strategy Comparison

```mermaid
flowchart TD
    subgraph NaivePriorityQueue["Naive PriorityQueue Approach (LeetCode Anti-Pattern)"]
        PQInsert["Offer new element: O(log K)"] --> PQEvict["Evict outgoing element: pq.remove(obj)"]
        PQEvict --> PQScan["FATAL FLAW: Array linear scan O(K) inside remove()!"]
        PQScan --> PQDegrade["Total Complexity across N items: O(N * K) Quadratic!"]
    end

    subgraph MonotonicDeque["Monotonic ArrayDeque Approach (Senior Production Idiom)"]
        MQPruneHead["Prune out-of-bounds indices from head: O(1)"] --> MQPruneTail["Prune smaller values from tail: O(1) amortized"]
        MQPruneTail --> MQOffer["Offer current index to tail: O(1)"]
        MQOffer --> MQOptimal["Every element pushed/popped at most once: Total O(N) Linear!"]
    end

    NaivePriorityQueue -.->|Refactored with Cache-Local Deque| MonotonicDeque

    style PQDegrade fill:#ffdddd,stroke:#ff0000,stroke-width:2px;
    style MQOptimal fill:#ddffdd,stroke:#00aa00,stroke-width:2px;
```

---

### Architectural Diagram: LFU Cache Multi-Tier Architecture

```mermaid
graph LR
    subgraph LFUCacheEngine["LFU Cache Internal Data Structures"]
        KT["keyTable: Map<Key, Node>"] --> N1["Node (K1, V1, Freq=1)"]
        KT --> N2["Node (K2, V2, Freq=2)"]
        KT --> N3["Node (K3, V3, Freq=2)"]

        MF["minFreq Scalar = 1"] -.-> L1["Freq List 1 (Tail = Eviction Target)"]
        L1 --> N1

        L2["Freq List 2"] --> N2
        N2 <--> N3
    end
    style MF fill:#ffffdd,stroke:#aaaa00,stroke-width:2px;
    style N1 fill:#ffdddd,stroke:#ff0000,stroke-width:2px;
```

---

### Senior Production Idioms vs Naive Anti-Patterns

| Problem Domain | Naive Anti-Pattern | Senior Production Idiom | Hardware / JVM Rationale |
|---|---|---|---|
| **Sliding Window Min/Max** | `PriorityQueue.remove(val)` ($O(K)$ removal) | **Monotonic `ArrayDeque`** ($O(1)$ amortized) | `PriorityQueue.remove()` performs an $O(K)$ linear scan; `ArrayDeque` uses cache-friendly contiguous circular array. |
| **Deep Graph Traversal** | Recursive DFS (`dfs(node)`) | **Iterative BFS / Deque DFS** | JVM stack frames are limited by `-Xss` ($\approx 10,000$ frames); deep recursion triggers fatal `StackOverflowError`. |
| **LRU / LFU Caching** | Polling entire collection on eviction | **LinkedHashMap / Multi-tier DLL** | Linked lists maintain order in $O(1)$ without scanning. |
| **Collection Growth** | `new ArrayList<>()` in loop | **Pre-sized `new ArrayList<>(size)`** | Prevents multiple $O(N)$ `System.arraycopy()` resizing copies and intermediate transient array GC churn. |
| **Domain State** | `int[]` or `Object[]` arrays | **Java Records** (`record Node(...)`) | Type safety, self-documenting code, zero overhead with JIT scalar replacement. |
| **Numeric Key Maps** | `Map<Integer, V>` | **Primitive arrays `int[]` or FastUtil** | Eliminates auto-boxing allocation churn and pointer dereference cache misses. |

## 6. Code Examples and Verified Output

Source mirrored in [JavaIdiomaticAlgorithmsDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/08-interview-drills/algorithms/JavaIdiomaticAlgorithmsDemo.java).

```java
package com.interview.mastery.drills;

import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.PriorityQueue;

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

        PriorityQueue<Map.Entry<Integer, Integer>> minHeap =
                new PriorityQueue<>(Map.Entry.comparingByValue());

        for (Map.Entry<Integer, Integer> entry : countMap.entrySet()) {
            minHeap.offer(entry);
            if (minHeap.size() > k) {
                minHeap.poll();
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
```

### Verified Real Output
```text
=== 1. Monotonic Stack (Next Greater Element) ===
Input: [2, 1, 2, 4, 3]
Next Greater: [4, 2, 4, -1, -1]

=== 2. Sliding Window (Longest Unique Substring) ===
Input: "abcabcbb" -> Longest Unique Length: 3

=== 3. Top-K Frequent Elements (Min-Heap) ===
Input: [1, 1, 1, 2, 2, 3, 4, 4, 4, 4] -> Top 2: [1, 4]

=== 4. Idiomatic Trie Prefix Search ===
Trie startsWith 'concur': true
Trie startsWith 'col': true
Trie startsWith 'jvm': false
```

---

## 7. Essential Algorithm Catalog (Quick Lookup)

| Pattern | Best Java Data Structure | Common Problem | Pitfall to Avoid |
|---|---|---|---|
| **Binary Search** | Primitive array `int[]` | Find First / Last occurrence | Midpoint overflow `(low + high) / 2` |
| **Two Pointers** | Sorted array / Linked List | 3Sum, Container with Most Water | Forgetting to skip duplicate values |
| **Sliding Window** | `Map<Character, Integer>` / `int[] freq` | Min Window Substring | Resetting window pointer backwards |
| **Monotonic Stack** | `ArrayDeque<Integer>` (indices) | Daily Temperatures, Largest Rectangle | Storing values instead of indices |
| **Top-K Heap** | `PriorityQueue<T>` (size $K$) | Kth Largest, Merge K Sorted Lists | Using Max-Heap of size $N$ ($O(N \log N)$) |
| **BFS Graph** | `Queue<Integer>` (`ArrayDeque`) | Shortest Path, Word Ladder | Adding node to queue without marking visited |
| **DFS / Backtracking** | Recursion + `List<T>` path | Subsets, Permutations, N-Queens | Forgetting to remove last item on backtrack |
| **Union-Find** | `int[] parent, int[] rank` | Redundant Connection, Islands | Missing path compression `parent[x] = find(parent[x])` |
| **Intervals** | Sort by start: `Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]))` | Merge Intervals, Meeting Rooms | Modifying input array during loop |

---

## 8. Common Algorithmic Traps in Interviews
1. **Integer Overflow in Binary Search**:
   - `int mid = (low + high) / 2;` overflows if `low + high > Integer.MAX_VALUE` (2,147,483,647), turning negative. Always use `low + ((high - low) >>> 1)`.
2. **`LinkedList` for Queues**:
   - `new LinkedList<>()` creates a heap node object (`Node` with 24 bytes overhead) for every single item offered and polled, causing severe GC pressure. `ArrayDeque` uses an unboxed circular array with zero node allocation.
3. **Double Counting in Frequency Maps**:
   - Modifying a collection while iterating over its keys throws `ConcurrentModificationException`. Use an iterator or collect keys first.

---

## 9. Interview Q&A Bank (15 Questions)

### Warm-Up (Questions 1–4)
1. **Why should you avoid `java.util.Stack` in coding interviews?**
   - *Spoken Answer (60s)*: "`java.util.Stack` extends `Vector`, which synchronizes every method invocation (`push`, `pop`, `peek`). This adds unnecessary monitor locking overhead in single-threaded algorithmic problems. Furthermore, extending `Vector` violates Liskov Substitution by allowing arbitrary index insertions. Use `ArrayDeque` instead."

2. **How does `ArrayDeque` work internally as a queue?**
   - *Spoken Answer (60s)*: "`ArrayDeque` is backed by a resizable Object array and maintains `head` and `tail` integer pointers. Elements are added and removed in $O(1)$ amortized time by wrapping pointers using bitwise masking (`(tail + 1) & (elements.length - 1)`)."

3. **What is the time complexity of building a heap from an array of $N$ elements?**
   - *Spoken Answer (60s)*: "Building a heap from an array using Floyd's bottom-up heap construction algorithm runs in $O(N)$ linear time, not $O(N \log N)$. This is because nodes at lower levels have shorter paths to sift down."

4. **Why is `mid = low + (high - low) / 2` safer than `(low + high) / 2`?**
   - *Spoken Answer (60s)*: "When `low` and `high` are large positive integers whose sum exceeds $2^{31} - 1$, `low + high` overflows into a negative number, resulting in an `ArrayIndexOutOfBoundsException`. The subtraction idiom prevents overflow."

### Intermediate (Questions 5–10)
5. **How do you find the Kth largest element in an unsorted array in $O(N)$ average time?**
   - *Spoken Answer (60s)*: "Using the Quickselect algorithm based on Quicksort partitioning. Partition the array around a pivot; if the pivot index matches $N - K$, return it. Otherwise, recurse into only one half, yielding average time $T(N) = N + N/2 + N/4 + \dots = O(N)$."

6. **What is the advantage of storing indices instead of values in a Monotonic Stack?**
   - *Spoken Answer (60s)*: "Storing indices allows you to calculate both the distance between elements (e.g., width of a histogram rectangle or days until warmer weather) and look up the original values in $O(1)$ directly from the input array."

7. **How does Path Compression optimize Union-Find?**
   - *Spoken Answer (60s)*: "During a `find(x)` operation, path compression flattens the tree structure by making every traversed node point directly to the root: `parent[x] = find(parent[x])`. Combined with union by rank, this achieves nearly constant $O(\alpha(N))$ amortized time per operation."

8. **When would you use a `BitSet` instead of a `boolean[]` or `HashSet<Integer>`?**
   - *Spoken Answer (60s)*: "A `BitSet` packs 64 boolean flags into a single `long`, using only 1 bit per state compared to 8 bits for a `boolean[]` and 24+ bytes for an entry in a `HashSet`. It is ideal for dense numeric ranges and high-throughput bitwise operations."

9. **How do you detect a cycle in a directed graph versus an undirected graph?**
   - *Spoken Answer (60s)*: "In an undirected graph, a cycle exists if a DFS encounters an already visited node that is not the direct parent. In a directed graph, a cycle exists only if a DFS encounters a node currently in the active recursion call stack (3-color DFS: unvisited, visiting, visited)."

10. **What is the sliding window maximum problem and what is its optimal time complexity?**
    - *Spoken Answer (60s)*: "Finding the maximum value in every window of size $K$ sliding across an array. It can be solved in $O(N)$ linear time using a monotonic decreasing deque that stores indices of candidate maximums."

### Senior/Staff (Questions 11–15)
11. **How do you implement an $O(1)$ LRU Cache without using `LinkedHashMap`?**
    - *Spoken Answer (60s)*: "Combine a `HashMap<K, Node>` for $O(1)$ lookups with a custom doubly linked list (`head` and `tail` sentinel nodes) for $O(1)$ node removal and insertion. On access or insertion, remove the node and re-insert it at the head (MRU). When size exceeds capacity, evict the node at the tail (LRU)."

12. **Why does Java's `Arrays.sort()` use Dual-Pivot Quicksort for primitives but TimSort for objects?**
    - *Spoken Answer (60s)*: "Object sorting requires stability (preserving original order of equal keys) to prevent surprising behavior when sorting by multiple columns. TimSort is stable and runs in $O(N)$ on partially sorted data. Dual-Pivot Quicksort is faster and uses less memory on primitive arrays, but is unstable."

13. **How would you find the median of a continuous, infinite data stream in $O(1)$ time?**
    - *Spoken Answer (60s)*: "Maintain two heaps: a max-heap for the lower half of numbers and a min-heap for the upper half. Keep their sizes balanced (differing by at most 1). The median is either the top of the larger heap or the average of both tops, queryable in $O(1)$."

14. **How do you avoid $O(N^2)$ worst-case performance when sorting with Quicksort on adversarial inputs?**
    - *Spoken Answer (60s)*: "Use randomized pivot selection or the median-of-three technique (choosing median of first, middle, and last elements). Alternatively, IntroSort switches from Quicksort to Heapsort if recursion depth exceeds $2 \log N$."

15. **What is the spatial locality advantage of `int[]` over `ArrayList<Integer>` during algorithm execution?**
    - *Spoken Answer (60s)*: "`int[]` stores contiguous 32-bit values directly in physical memory, enabling hardware CPU prefetchers to load entire 64-byte cache lines. `ArrayList<Integer>` stores references to heap objects scattered across memory, causing frequent CPU L1/L2 cache misses."

16. **Why is `PriorityQueue.remove(Object)` an asymptotic trap in sliding window problems, and how does a Monotonic Deque solve it?**
    - *Spoken Answer (60s)*: "`PriorityQueue` is implemented as an array-backed binary heap. While `peek()` is $O(1)$ and `offer()` / `poll()` are $O(\log K)$, calling `remove(Object)` for an arbitrary expired sliding-window element requires an $O(K)$ linear scan through the array to find the object before triggering an $O(\log K)$ sift-down. Across an array of $N$ elements, this degrades the sliding window algorithm into $O(N \cdot K)$ quadratic complexity. In contrast, a Monotonic `ArrayDeque` stores indices and maintains elements in strictly decreasing order: elements are popped from the tail when smaller than the incoming element, and popped from the head only when sliding out of window bounds. Because every element is pushed once and popped at most once across the entire run, the aggregate operations are bounded by $2N$, guaranteeing strict $O(N)$ linear time."

17. **How do you architect an $O(1)$ LFU (Least Frequently Used) cache in core Java, and how does the `minFreq` pointer eliminate $O(N)$ frequency scans?**
    - *Spoken Answer (60s)*: "An $O(1)$ LFU cache requires three core components: a `keyTable` (`Map<K, Node>`) for $O(1)$ key lookups, a `freqTable` (`Map<Integer, DoublyLinkedList<Node>>`) grouping nodes into bidirectional lists by frequency count, and an integer `minFreq` scalar tracking the minimum active access frequency. On `get(key)`, the node is looked up, unlinked from its current frequency list in $O(1)$, and inserted at the head of the `freq + 1` list. If the old frequency was equal to `minFreq` and that list became empty, `minFreq` is incremented by 1. On `put()` under capacity overflow, the cache evicts the tail node of `freqTable.get(minFreq)` in $O(1)$ time without scanning, and initializes the incoming node at frequency 1 while resetting `minFreq = 1`."

---

## 10. Spot the Bug / Predict the Output

### Snippet 1
```java
public class ArrayDequeWrappingPuzzle {
    public static void main(String[] args) {
        ArrayDeque<Integer> deque = new ArrayDeque<>(2);
        deque.offer(10);
        deque.offer(20);
        deque.poll(); // Removes 10; head pointer wraps via bitwise mask
        deque.offer(30);

        System.out.println("Size: " + deque.size());
        System.out.println("Peek First: " + deque.peekFirst());
        System.out.println("Peek Last: " + deque.peekLast());
    }
}
```
**Question**: What is printed, and how does `ArrayDeque` manage capacity internally?
<details><summary>Solution</summary>
**Output**:
```text
Size: 2
Peek First: 20
Peek Last: 30
```
**Explanation**: `ArrayDeque` uses a contiguous circular array whose capacity is always a power of 2. Pointers wrap around using bitwise masking: `head = (head + 1) & (elements.length - 1)`. When 10 is polled and 30 is offered, the deque reuses physical array slot 0 without reallocating or shifting elements.
</details>

---

### Snippet 2
```java
public class PriorityQueueIterationTrap {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        pq.offer(50);
        pq.offer(10);
        pq.offer(30);

        System.out.print("Iteration: ");
        for (int v : pq) {
            System.out.print(v + " ");
        }
        System.out.println();
    }
}
```
**Question**: Does the `for-each` loop print the elements in sorted order (`10 30 50`)?
<details><summary>Solution</summary>
**Output**: `Iteration: 10 50 30`
**Explanation**: No! A common interview pitfall is assuming `PriorityQueue.iterator()` traverses elements in sorted heap order. In the OpenJDK, `PriorityQueue.iterator()` simply iterates over the raw backing array `Object[]` in index order. The binary min-heap property only guarantees that `queue[0]` is the minimum; child nodes are partially ordered. To read elements in sorted order, you must call `.poll()` until empty.
</details>

---

### Snippet 3
```java
public class KahnCycleDetectionPuzzle {
    public static void main(String[] args) {
        Map<String, List<String>> graph = new HashMap<>();
        graph.put("A", List.of("B"));
        graph.put("B", List.of("C"));
        graph.put("C", List.of("A")); // Circular cycle: A -> B -> C -> A

        Map<String, Integer> inDegree = new HashMap<>();
        for (String u : graph.keySet()) {
            inDegree.putIfAbsent(u, 0);
            for (String v : graph.get(u)) inDegree.put(v, inDegree.getOrDefault(v, 0) + 1);
        }

        Deque<String> queue = new ArrayDeque<>();
        for (var entry : inDegree.entrySet()) {
            if (entry.getValue() == 0) queue.offer(entry.getKey());
        }

        System.out.println("Zero in-degree count: " + queue.size());
    }
}
```
**Question**: What is printed, and how does Kahn's algorithm prove the existence of a cycle?
<details><summary>Solution</summary>
**Output**: `Zero in-degree count: 0`
**Explanation**: In a circular cycle, every node has at least one incoming edge (`inDegree >= 1`). Because no vertex has `inDegree == 0`, the queue starts empty and 0 nodes are processed. Because processed count ($0$) is less than total vertices ($3$), Kahn's algorithm mathematically proves a cycle exists.
</details>

---

## 11. Revision Box

### Core Principles Summary
- Stack: `Deque<T> = new ArrayDeque<>()`; never use `Stack`.
- Queue: `Queue<T> = new ArrayDeque<>()`; avoid `LinkedList`.
- Top-K: Min-Heap of size $K$ gives $O(N \log K)$; building heap from array is $O(N)$.
- Binary Search: `mid = low + ((high - low) >>> 1)` prevents integer overflow.
- Monotonic Stack stores **indices**, not values, for $O(N)$ Next Greater Element.
- Sliding Window maintains a 2-pointer range and updates indices via hash map or array.
- Dual-Pivot Quicksort for primitives (unstable, fast); TimSort for objects (stable, $O(N)$ best case).

### 10-Item Rapid Recall Checklist

1. [ ] **ArrayDeque Over Stack**: Never use `java.util.Stack`; it extends `Vector` and synchronizes every operation. Use `ArrayDeque` with `push()`/`pop()`.
2. [ ] **ArrayDeque Over LinkedList**: Never use `LinkedList` for queues; it allocates 24-byte `Node` heap wrappers per item. `ArrayDeque` uses unboxed contiguous memory.
3. [ ] **Binary Search Overflow**: Always calculate mid as `low + ((high - low) >>> 1)` or `low + (high - low) / 2`; never `(low + high) / 2`.
4. [ ] **PriorityQueue Remove Trap**: Avoid `PriorityQueue.remove(Object)` in sliding windows; it executes an $O(K)$ linear scan. Use a Monotonic Deque for $O(1)$ amortized eviction.
5. [ ] **PriorityQueue Iterator Trap**: `for (int x : pq)` iterates over the un-sorted backing array; only successive `.poll()` calls guarantee sorted order.
6. [ ] **Monotonic Deque Invariant**: Pop smaller elements from the tail before inserting; peek head for the current window maximum in $O(1)$.
7. [ ] **Pre-Sizing HashMaps**: Always initialize with `(int)(expected / 0.75f + 1)` in high-volume pipelines to eliminate table resize and rehash pauses.
8. [ ] **Iterative Graph Traversal**: Replace recursive DFS with an explicit `ArrayDeque` on the heap to eliminate `-Xss` stack overflow crashes on deep graphs.
9. [ ] **Kahn's Cycle Detection**: Enqueue in-degree 0 nodes; if total dequeued nodes is less than graph vertices, a directed cycle exists.
10. [ ] **$O(1)$ LFU Architecture**: Combine a key-to-node map with a frequency-to-doubly-linked-list map and a `minFreq` scalar pointer to evict in $O(1)$ without scanning.

---

## 12. Sources
- OpenJDK: `java.util.ArrayDeque`, `java.util.PriorityQueue`, `java.util.Arrays` source code.
- Cormen, Leiserson, Rivest, Stein: *Introduction to Algorithms* (CLRS).
- Joshua Bloch: *Effective Java* 3rd Ed. — Collection and Performance items.
