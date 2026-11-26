import React from 'react';

interface PosterSkeletonGridProps {
  count?: number;
}

export const PosterSkeletonCard: React.FC = () => {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      <div className="rideau-skeleton relative aspect-[9/14] w-full overflow-hidden rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4 flex flex-col justify-between">
        {/* Top location placeholder */}
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-20 rounded-full bg-[var(--rideau-surface-2)]" />
          <div className="h-2.5 w-12 rounded-full bg-[var(--rideau-surface-2)]" />
        </div>

        {/* Bottom category + title placeholders */}
        <div className="space-y-2">
          <div className="h-2.5 w-24 rounded-full bg-[var(--rideau-surface-2)]" />
          <div className="h-5 w-4/5 rounded-md bg-[var(--rideau-surface-3)]" />
          <div className="h-5 w-3/5 rounded-md bg-[var(--rideau-surface-3)]" />
        </div>
      </div>

      {/* Metadata line placeholder */}
      <div className="px-0.5">
        <div className="rideau-skeleton h-3 w-28 rounded-full bg-[var(--rideau-surface)]" />
      </div>
    </div>
  );
};

export const PosterSkeletonGrid: React.FC<PosterSkeletonGridProps> = ({ count = 4 }) => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement des séries en cours"
      className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6"
    >
      {Array.from({ length: count }, (_, idx) => (
        <PosterSkeletonCard key={idx} />
      ))}
    </div>
  );
};
