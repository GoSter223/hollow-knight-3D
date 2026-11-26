'use client';

import React, { useEffect, useState } from 'react';

function dispatchKey(code: string, type: 'keydown' | 'keyup') {
  window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

export default function TouchControls() {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    check();
  }, []);

  if (!isTouch) return null;

  const holdBtn = (code: string, label: string, extraClass = '') => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      dispatchKey(code, 'keydown');
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      dispatchKey(code, 'keyup');
    },
    children: label,
    className: `select-none active:scale-90 transition rounded-full border border-white/35 bg-black/60 text-white font-sans text-xs font-semibold flex items-center justify-center backdrop-blur-sm ${extraClass}`,
  });

  return (
    <div className="fixed inset-x-0 bottom-4 z-30 flex items-end justify-between px-5 pointer-events-none">
      {/* Left D-Pad */}
      <div className="relative w-36 h-36 pointer-events-auto">
        <button {...holdBtn('KeyW', '▲', 'absolute top-0 left-12 w-12 h-12')} />
        <button {...holdBtn('KeyS', '▼', 'absolute bottom-0 left-12 w-12 h-12')} />
        <button {...holdBtn('KeyA', '◀', 'absolute top-12 left-0 w-12 h-12')} />
        <button {...holdBtn('KeyD', '▶', 'absolute top-12 right-0 w-12 h-12')} />
      </div>

      {/* Right Combat & Spell Cluster */}
      <div className="grid grid-cols-3 gap-2 pointer-events-auto">
        <button {...holdBtn('KeyQ', 'Spirit', 'w-12 h-12 border-sky-300/60')} />
        <button {...holdBtn('KeyE', 'Dive', 'w-12 h-12 border-sky-300/60')} />
        <button {...holdBtn('KeyF', 'Focus', 'w-12 h-12 border-emerald-300/60')} />
        <button {...holdBtn('KeyX', 'Pogo', 'w-12 h-12')} />
        <button {...holdBtn('KeyJ', 'NAIL', 'w-14 h-14 bg-white/20 border-white text-sm')} />
        <button {...holdBtn('Space', 'JUMP', 'w-14 h-14 bg-sky-500/25 border-sky-200')} />
        <button {...holdBtn('KeyK', 'DASH', 'w-12 h-12 col-span-2 w-full rounded-xl')} />
        <button {...holdBtn('KeyG', 'Talk', 'w-12 h-12 border-amber-300/60')} />
      </div>
    </div>
  );
}
