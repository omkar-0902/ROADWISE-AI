import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-[16px] w-full' }) => (
  <div className={`app-skeleton rounded-tag ${className}`} aria-hidden="true" />
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="border border-outline bg-surface divide-y divide-outline" aria-busy="true" aria-label="Loading records">
    <div className="px-[16px] py-[12px] bg-surface-soft flex gap-[16px]">
      <SkeletonBlock className="h-[14px] w-[80px]" />
      <SkeletonBlock className="h-[14px] w-[160px]" />
      <SkeletonBlock className="h-[14px] w-[100px]" />
      <SkeletonBlock className="h-[14px] w-[90px] ml-auto" />
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="px-[16px] py-[16px] flex items-center gap-[16px]">
        <SkeletonBlock className="h-[16px] w-[84px]" />
        <SkeletonBlock className="h-[16px] w-[200px]" />
        <SkeletonBlock className="h-[16px] w-[120px] hidden sm:block" />
        <SkeletonBlock className="h-[20px] w-[96px] ml-auto" />
      </div>
    ))}
  </div>
);
