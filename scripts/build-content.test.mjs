import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODULES_CONFIG,
  extractMetadata,
  normalizeDifficulty,
  normalizeMermaidCode,
  parseFrontmatter,
  parseInterviewQuestionsFromSection,
  parsePuzzlesFromSection,
  renderMarkdownWithMathAndLinks,
  resolveInternalLink,
} from './content-parser.mjs';

test('normalizes varied difficulty labels into 4 canonical tiers', () => {
  assert.equal(normalizeDifficulty('Core to Advanced'), 'Core');
  assert.equal(normalizeDifficulty('Intermediate to Advanced'), 'Intermediate');
  assert.equal(normalizeDifficulty('Advanced'), 'Advanced');
  assert.equal(normalizeDifficulty('Advanced to Expert'), 'Advanced');
  assert.equal(normalizeDifficulty('Advanced / Staff'), 'Expert / Staff');
  assert.equal(normalizeDifficulty('Senior / Staff / Architect'), 'Expert / Staff');
  assert.equal(normalizeDifficulty('Expert'), 'Expert / Staff');
});

test('extracts metadata from both bullet lists and text fences plus frontmatter', () => {
  const md = `---
video: https://www.youtube.com/watch?v=dQw4w9WgXcQ
chapters:
  - 0:00 Overview
  - 02:30 Deep Dive
tags: [CustomTag]
---
# 36. Lambdas

\`\`\`text
Module: 04-functional-and-modern-java
Difficulty: Advanced
Estimated Study Time: 45–60 minutes
Java Versions Covered: Java 8, Java 11, Java 21
\`\`\`

## 1. Title and Metadata Block
- **Topic**: Lambdas and invokedynamic
`;
  const { frontmatter, body } = parseFrontmatter(md);
  const meta = extractMetadata(body, '36-lambdas.md', MODULES_CONFIG[3], frontmatter);
  assert.equal(meta.title, 'Lambdas');
  assert.equal(meta.difficultyTier, 'Advanced');
  assert.equal(meta.estimatedMinutes, 53);
  assert.deepEqual(meta.javaVersions, ['Java 8', 'Java 11', 'Java 21']);
  assert.equal(meta.video?.provider, 'youtube');
  assert.equal(meta.video?.chapters.length, 2);
  assert.equal(meta.video?.chapters[1].seconds, 150);
  assert.ok(meta.tags.includes('CustomTag'));
});

test('protects inline and display KaTeX math from Marked underscore mangling and ignores currency', () => {
  const md = `
Total revenue was $120,000 and cloud savings reached $240,000 annually.

Formula: $O(\\log N)$ and $N_{\\text{threads}} = N_{\\text{CPU}} \\times 2$.

$$
\\Delta \\text{tokens} = \\frac{a_1 + b_2}{10^9}
$$
`;
  const { html } = renderMarkdownWithMathAndLinks(md, { sourceFileRel: 'test.md' });
  assert.match(html, /\$120,000/);
  assert.match(html, /\$240,000/);
  assert.match(html, /class="katex"/);
  assert.match(html, /class="math-display"/);
  assert.doesNotMatch(html, /<em>threads<\/em>/);
});

test('parses Pattern A (H4), Pattern B (numbered), Pattern C (Rapid-Fire), and Behavioral STAR Q&As', () => {
  const modA = `
### Warm-Up
#### Q1: What is JVM?
- **60-Second Spoken Answer**: "An abstract computing machine."
- **Deep Dive Answer**: Details here.
- **Follow-Up**: What is JRE?
  - *Answer*: Runtime environment.
`;
  const resA = parseInterviewQuestionsFromSection(modA, {
    noteSlug: '01-jvm',
    noteTitle: 'JVM',
    noteNumber: 1,
    moduleSlug: '01-jvm-internals',
    moduleNumber: '01',
    moduleTitle: 'JVM Internals',
    difficultyTier: 'Core',
    isBehavioral: false,
    isRapidFire: false,
  });
  assert.equal(resA.length, 1);
  assert.equal(resA[0].mcqEligible, true);
  assert.ok(resA[0].deepDiveRaw);
  assert.ok(resA[0].followUpRaw);

  const modB = `
### Senior/Staff Questions
7. **Why use ReentrantLock?**
   - *60-Second Spoken Answer*: "It avoids carrier pinning in Java 21."
   - *Follow-up*: JEP 491 resolves synchronized pinning in Java 24+.
`;
  const resB = parseInterviewQuestionsFromSection(modB, {
    noteSlug: '51-vt',
    noteTitle: 'Virtual Threads',
    noteNumber: 51,
    moduleSlug: '05-concurrency',
    moduleNumber: '05',
    moduleTitle: 'Concurrency',
    difficultyTier: 'Expert / Staff',
    isBehavioral: false,
    isRapidFire: false,
  });
  assert.equal(resB.length, 1);
  assert.equal(resB[0].tier, 'senior-staff');
  assert.equal(resB[0].mcqEligible, true);

  const modC = `
1. **What is GC?**
   - *Answer*: Automatic memory reclamation.
`;
  const resC = parseInterviewQuestionsFromSection(modC, {
    noteSlug: '70-rf',
    noteTitle: 'Rapid Fire',
    noteNumber: 70,
    moduleSlug: '08-interview-drills',
    moduleNumber: '08',
    moduleTitle: 'Interview Drills',
    difficultyTier: 'Expert / Staff',
    isBehavioral: false,
    isRapidFire: true,
    rapidFireModuleNumber: '01',
  });
  assert.equal(resC.length, 1);
  assert.equal(resC[0].moduleSlug, '01-jvm-internals');
  assert.equal(resC[0].source, 'rapid-fire');

  const beh = `
### Scenario 1: Conflict Resolution
- **Question**: *"Tell me about a time you disagreed with an architect."*
- **Situation**: Payments rewrite.
- **Result**: Launched on time.
`;
  const resBeh = parseInterviewQuestionsFromSection(beh, {
    noteSlug: '69-beh',
    noteTitle: 'Behavioral',
    noteNumber: 69,
    moduleSlug: '08-interview-drills',
    moduleNumber: '08',
    moduleTitle: 'Interview Drills',
    difficultyTier: 'Expert / Staff',
    isBehavioral: true,
    isRapidFire: false,
  });
  assert.equal(resBeh.length, 1);
  assert.equal(resBeh[0].mcqEligible, false);
});

test('parses mixed <details>, #### Solution, and indented puzzle blocks', () => {
  const md = `
### Exercise 1: Details Spoiler
\`\`\`java
int x = 1;
\`\`\`
<details><summary>Solution</summary>
Output: 1
</details>

    ### Exercise 2: Indented Puzzle
    \`\`\`java
    int y = 2;
    \`\`\`
    <details><summary>Solution</summary>
    Output: 2
    </details>

### Exercise 3: H4 Solution
\`\`\`java
int z = 3;
\`\`\`
#### Solution
- **Output**: 3
`;
  const puzzles = parsePuzzlesFromSection(md, '02-test');
  assert.equal(puzzles.length, 3);
  assert.match(puzzles[1].solutionMd, /Output: 2/);
  assert.match(puzzles[2].solutionMd, /Output\*\*: 3/);
});

test('rewrites legacy links and local file:/// example URLs while leaving non-corpus file:/// intact', () => {
  const linkContext = {
    notesBySlug: new Map([
      ['19-records-sealed-classes-and-pattern-matching', { slug: '19-records-sealed-classes-and-pattern-matching', number: 19 }],
      ['61-design-patterns-in-java', { slug: '61-design-patterns-in-java', number: 61 }],
    ]),
    notesByNumber: new Map([
      [19, { slug: '19-records-sealed-classes-and-pattern-matching' }],
      [61, { slug: '61-design-patterns-in-java' }],
    ]),
    metaByFilename: new Map(),
    examplesByPath: new Map([
      ['examples/03-collections/hashmap-internals/HashMapInternalsDemo.java', { slug: '03-collections--hashmap-internals--hashmapinternalsdemo' }],
    ]),
    examplesByName: new Map([
      ['HashMapInternalsDemo.java', { slug: '03-collections--hashmap-internals--hashmapinternalsdemo' }],
    ]),
  };

  const legacy = resolveInternalLink('../02-language-fundamentals/26-records-sealed-classes-and-pattern-matching.md', '62.md', linkContext);
  assert.equal(legacy.resolved, '/notes/19-records-sealed-classes-and-pattern-matching');
  assert.equal(legacy.warning?.type, 'legacy-link');

  const ex = resolveInternalLink('file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/hashmap-internals/HashMapInternalsDemo.java', '30.md', linkContext);
  assert.equal(ex.resolved, '/examples/03-collections--hashmap-internals--hashmapinternalsdemo');

  const xxe = resolveInternalLink('file:///etc/passwd', '58.md', linkContext);
  assert.equal(xxe.resolved, 'file:///etc/passwd');
  assert.equal(xxe.warning, null);
});

test('normalizes Mermaid v12 syntax quirks in flowcharts and sequence diagrams', () => {
  const fc = normalizeMermaidCode('flowchart TD\nA -.->|call()| B\nB["say \\"hi\\""]');
  assert.equal(fc.normalized, true);
  assert.match(fc.code, /\|"call\(\)"\|/);
  assert.match(fc.code, /#quot;hi#quot;/);

  const sd = normalizeMermaidCode('sequenceDiagram\nNote over A,B,C: One; two');
  assert.equal(sd.normalized, true);
  assert.match(sd.code, /Note over A,C: One#59; two/);
});
