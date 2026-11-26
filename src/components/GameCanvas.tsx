'use client';

import React, { useEffect, useRef } from 'react';
import { HollowKnight3DEngine } from '@/game/engine';

export default function GameCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new HollowKnight3DEngine(el);
    return () => {
      engine.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#05060a]"
      aria-label="Hollow Knight 3D Open World Viewport"
    />
  );
}
