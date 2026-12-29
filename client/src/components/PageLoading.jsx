import React from 'react';

/** Kerangka halaman member dan admin selama isinya dimuat. */
export function PageSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Memuat halaman</span>
      <div className="h-8 w-2/5 rounded-lg bg-white/[0.06]" />
      <div className="h-48 rounded-2xl bg-white/[0.06]" />
      <div className="h-5 w-3/5 rounded-lg bg-white/[0.05]" />
      <div className="h-28 rounded-2xl bg-white/[0.05]" />
    </div>
  );
}

/** Dipakai sebelum halaman utama atau halaman masuk siap. */
export function FullPageLoading() {
  return (
    <div role="status" className="min-h-[100dvh] flex items-center justify-center">
      <span className="sr-only">Memuat Trisis Gym</span>
      <img src="/logo-mark.png" alt="" className="w-24 h-24" />
    </div>
  );
}
