import { useEffect, useState } from 'react';

export type LayoutMode = 'mobile' | 'tablet' | 'desktop';

const getWidth = () => (typeof window === 'undefined' ? 1280 : window.innerWidth);

const getLayoutMode = (width: number): LayoutMode => {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
};

export function useLayout() {
  const [layout, setLayout] = useState<LayoutMode>(() => getLayoutMode(getWidth()));

  useEffect(() => {
    const onResize = () => setLayout(getLayoutMode(getWidth()));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return {
    layout,
    isMobile: layout === 'mobile',
    isTablet: layout === 'tablet',
    isDesktop: layout === 'desktop',
  };
}
