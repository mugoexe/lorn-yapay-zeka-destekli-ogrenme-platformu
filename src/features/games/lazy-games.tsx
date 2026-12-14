"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const GameLoadingFallback = () => (
  <div className="mx-auto max-w-5xl space-y-5">
    <Skeleton className="h-12 w-full rounded-2xl" />
    <Skeleton className="h-[360px] w-full rounded-2xl" />
  </div>
);

export const LazyMatchGame = dynamic(() => import("@/features/games/match-game"), {
  ssr: false,
  loading: GameLoadingFallback,
});

export const LazyBlastGame = dynamic(() => import("@/features/games/blast-game"), {
  ssr: false,
  loading: GameLoadingFallback,
});

export const LazyBlocksGame = dynamic(() => import("@/features/games/blocks-game"), {
  ssr: false,
  loading: GameLoadingFallback,
});

