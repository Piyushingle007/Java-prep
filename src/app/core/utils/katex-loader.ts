let katexStylesRequested = false;

/**
 * Loads KaTeX stylesheet (and its font-face rules) lazily on demand
 * so routes without mathematical notation pay zero KaTeX asset cost.
 */
export function ensureKatexStyles(): void {
  if (katexStylesRequested || typeof document === 'undefined') return;
  if (document.querySelector('link[data-katex-css]')) {
    katexStylesRequested = true;
    return;
  }
  katexStylesRequested = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('katex/katex.min.css', document.baseURI).toString();
  link.setAttribute('data-katex-css', 'true');
  document.head.appendChild(link);
}
