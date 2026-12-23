'use client';

// Loading skeleton in the growth palette, instead of a bare spinner. The
// initial (non-embedded) skeleton is deliberately neutral — a centered
// entry-card silhouette with no sidebar/menu shapes — because at that point
// the session has not resolved yet and the app must not flash either the
// signed-out screen or the authenticated menu. `embedded` keeps the app
// content silhouette for in-app loading, where the real sidebar is already
// on screen for an authenticated (or explicitly demo) session.
function SkeletonMain() {
  return (
    <div className="skeleton-main" aria-hidden="true">
      <div className="skeleton-heading">
        <span className="skeleton-block skeleton-title" />
        <span className="skeleton-block skeleton-subtitle" />
      </div>
      <div className="skeleton-summary">
        <span className="skeleton-block" />
        <span className="skeleton-block" />
        <span className="skeleton-block" />
        <span className="skeleton-block" />
      </div>
      <span className="skeleton-block skeleton-map" />
      <div className="skeleton-cards">
        <span className="skeleton-block" />
        <span className="skeleton-block" />
        <span className="skeleton-block" />
      </div>
    </div>
  );
}

export function LoadingState({ embedded = false }: { embedded?: boolean }) {
  if (embedded) {
    return (
      <div className="app-skeleton is-embedded" role="status" aria-busy="true">
        <SkeletonMain />
        <span className="sr-only">Preparando seu espaço…</span>
      </div>
    );
  }
  return (
    <div className="app-skeleton entry-skeleton" role="status" aria-busy="true">
      <div className="skeleton-entry-topbar" aria-hidden="true">
        <span className="skeleton-block skeleton-brand" />
        <span className="skeleton-block skeleton-theme" />
      </div>
      <div className="skeleton-entry-card" aria-hidden="true">
        <span className="skeleton-block skeleton-entry-pill" />
        <span className="skeleton-block skeleton-entry-title" />
        <span className="skeleton-block skeleton-entry-copy" />
        <span className="skeleton-block skeleton-entry-copy is-short" />
        <span className="skeleton-block skeleton-entry-button" />
        <span className="skeleton-block skeleton-entry-button" />
      </div>
      <span className="sr-only">Preparando seu espaço…</span>
    </div>
  );
}
