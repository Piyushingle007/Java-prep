import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { ContentDataService } from './core/services/content-data.service';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        {
          provide: ContentDataService,
          useValue: {
            manifest: () => null,
            manifestLoading: () => false,
            manifestError: () => null,
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the app shell with brand title and search trigger', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Core Java Studio');
    expect(el.querySelector('.search-trigger')).toBeTruthy();
  });

  it('cycles theme preference when clicking theme toggle', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const btn = (fixture.nativeElement as HTMLElement).querySelector('.theme-toggle-btn') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    btn.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['mode']).toBe('light');
    btn.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['mode']).toBe('dark');
  });
});
