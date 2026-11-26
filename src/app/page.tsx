'use client';

import dynamic from 'next/dynamic';
import HollowKnightHUD from '@/components/HollowKnightHUD';
import TouchControls from '@/components/TouchControls';

const GameCanvas = dynamic(() => import('@/components/GameCanvas'), {
  ssr: false,
});

export default function HomePage() {
  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#05060a]">
      <GameCanvas />
      <HollowKnightHUD />
      <TouchControls />
    </main>
  );
}
