import { Injectable, signal } from '@angular/core';
import {
  ContentManifest,
  InterviewQuestion,
  JavaExample,
  MetaDocDetail,
  NoteDetail,
  RevisionBundle,
  SearchIndexBundle,
  StudyPlanBundle,
} from '../models/study.models';
import { StudySearchEngine } from '../../shared/components/search-palette/search-engine';

@Injectable({ providedIn: 'root' })
export class ContentDataService {
  readonly manifest = signal<ContentManifest | null>(null);
  readonly manifestLoading = signal<boolean>(true);
  readonly manifestError = signal<string | null>(null);

  private manifestPromise: Promise<ContentManifest> | null = null;
  private readonly noteCache = new Map<string, Promise<NoteDetail>>();
  private readonly metaCache = new Map<string, Promise<MetaDocDetail>>();
  private readonly exampleCache = new Map<string, Promise<JavaExample>>();
  private questionsPromise: Promise<InterviewQuestion[]> | null = null;
  private revisionPromise: Promise<RevisionBundle> | null = null;
  private studyPlanPromise: Promise<StudyPlanBundle> | null = null;
  private examplesPromise: Promise<JavaExample[]> | null = null;
  private searchIndexPromise: Promise<SearchIndexBundle> | null = null;
  private searchEnginePromise: Promise<StudySearchEngine> | null = null;

  constructor() {
    this.loadManifest().catch(() => undefined);
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      try {
        const basePath = new URL(document.baseURI).pathname.replace(/\/$/, '');
        const relPath = window.location.pathname.startsWith(basePath)
          ? window.location.pathname.slice(basePath.length)
          : window.location.pathname;
        const noteMatch = /^\/notes\/([^/?#]+)/.exec(relPath);
        if (noteMatch?.[1]) {
          this.loadNote(decodeURIComponent(noteMatch[1])).catch(() => undefined);
        }
        const metaMatch = /^\/meta\/([^/?#]+)/.exec(relPath);
        if (metaMatch?.[1]) {
          this.loadMeta(decodeURIComponent(metaMatch[1])).catch(() => undefined);
        }
      } catch {
        // Ignore malformed URLs in synthetic environments
      }
    }
  }

  private resolveAssetUrl(relativePath: string): string {
    const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
    return new URL(relativePath, base).toString();
  }

  private async fetchJson<T>(relativePath: string): Promise<T> {
    const res = await fetch(this.resolveAssetUrl(relativePath));
    if (!res.ok) {
      throw new Error(`Failed to load ${relativePath} (${res.status})`);
    }
    return (await res.json()) as T;
  }

  loadManifest(): Promise<ContentManifest> {
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestLoading.set(true);
    this.manifestError.set(null);
    this.manifestPromise = this.fetchJson<ContentManifest>('data/manifest.json')
      .then((data) => {
        this.manifest.set(data);
        this.manifestLoading.set(false);
        return data;
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Could not load study manifest.';
        this.manifestError.set(msg);
        this.manifestLoading.set(false);
        this.manifestPromise = null;
        throw err;
      });
    return this.manifestPromise;
  }

  retryManifest(): Promise<ContentManifest> {
    this.manifestPromise = null;
    return this.loadManifest();
  }

  loadNote(slug: string): Promise<NoteDetail> {
    const cached = this.noteCache.get(slug);
    if (cached) return cached;
    const p = this.fetchJson<NoteDetail>(`data/notes/${slug}.json`).catch((err: unknown) => {
      this.noteCache.delete(slug);
      throw err;
    });
    this.noteCache.set(slug, p);
    return p;
  }

  loadMeta(slug: string): Promise<MetaDocDetail> {
    const cached = this.metaCache.get(slug);
    if (cached) return cached;
    const p = this.fetchJson<MetaDocDetail>(`data/meta/${slug}.json`).catch((err: unknown) => {
      this.metaCache.delete(slug);
      throw err;
    });
    this.metaCache.set(slug, p);
    return p;
  }

  loadQuestions(): Promise<InterviewQuestion[]> {
    if (!this.questionsPromise) {
      this.questionsPromise = this.fetchJson<InterviewQuestion[]>('data/questions.json').catch(
        (err: unknown) => {
          this.questionsPromise = null;
          throw err;
        }
      );
    }
    return this.questionsPromise;
  }

  loadRevision(): Promise<RevisionBundle> {
    if (!this.revisionPromise) {
      this.revisionPromise = this.fetchJson<RevisionBundle>('data/revision.json').catch(
        (err: unknown) => {
          this.revisionPromise = null;
          throw err;
        }
      );
    }
    return this.revisionPromise;
  }

  loadStudyPlan(): Promise<StudyPlanBundle> {
    if (!this.studyPlanPromise) {
      this.studyPlanPromise = this.fetchJson<StudyPlanBundle>('data/study-plan.json').catch(
        (err: unknown) => {
          this.studyPlanPromise = null;
          throw err;
        }
      );
    }
    return this.studyPlanPromise;
  }

  loadExamples(): Promise<JavaExample[]> {
    if (!this.examplesPromise) {
      this.examplesPromise = this.fetchJson<JavaExample[]>('data/examples.json').catch(
        (err: unknown) => {
          this.examplesPromise = null;
          throw err;
        }
      );
    }
    return this.examplesPromise;
  }

  loadExample(slug: string): Promise<JavaExample> {
    const cached = this.exampleCache.get(slug);
    if (cached) return cached;
    const p = this.fetchJson<JavaExample>(`data/examples/${slug}.json`).catch((err: unknown) => {
      this.exampleCache.delete(slug);
      throw err;
    });
    this.exampleCache.set(slug, p);
    return p;
  }

  loadSearchIndex(): Promise<SearchIndexBundle> {
    if (!this.searchIndexPromise) {
      this.searchIndexPromise = this.fetchJson<SearchIndexBundle>('data/search-index.json').catch(
        (err: unknown) => {
          this.searchIndexPromise = null;
          throw err;
        }
      );
    }
    return this.searchIndexPromise;
  }

  loadSearchEngine(): Promise<StudySearchEngine> {
    if (!this.searchEnginePromise) {
      this.searchEnginePromise = this.loadSearchIndex()
        .then((bundle) => new StudySearchEngine(bundle))
        .catch((err: unknown) => {
          this.searchEnginePromise = null;
          throw err;
        });
    }
    return this.searchEnginePromise;
  }
}
