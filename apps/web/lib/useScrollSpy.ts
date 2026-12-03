'use client';

import { useEffect, useState } from 'react';

/**
 * Highlights the section whose top edge has most recently crossed the
 * reading line near the top of the viewport (navbar-aware).
 */
export function useScrollSpy(ids: readonly string[], offsetPx = 120) {
  const [activeId, setActiveId] = useState(ids[0] ?? '');
  const idsKey = ids.join('\0');

  useEffect(() => {
    const sectionIds = idsKey ? idsKey.split('\0') : [];
    if (sectionIds.length === 0) return;

    const update = () => {
      let current = sectionIds[0] ?? '';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offsetPx) {
          current = id;
        }
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [idsKey, offsetPx]);

  return activeId;
}
