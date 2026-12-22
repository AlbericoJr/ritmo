'use client';

// Loading skeleton with the app silhouette (sidebar + heading + summary
// cards + map panel + habit cards) in the growth palette, instead of a bare
// spinner. The dynamic-import fallback renders this on the server, so the
// first HTML already carries the shape of the app. `embedded` drops the
// sidebar silhouette for the in-app loading state, where the real sidebar
// is already on screen.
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
    <div className="app-skeleton" role="status" aria-busy="true">
      <div className="skeleton-sidebar" aria-hidden="true">
        <span className="skeleton-block skeleton-brand" />
        <span className="skeleton-block skeleton-nav" />
        <span className="skeleton-block skeleton-nav" />
        <span className="skeleton-block skeleton-nav" />
        <span className="skeleton-block skeleton-nav" />
        <span className="skeleton-block skeleton-nav" />
      </div>
      <SkeletonMain />
      <span className="sr-only">Preparando seu espaço…</span>
    </div>
  );
}
