import { useEffect, useState, type RefObject } from 'react';

/** The host can suspend an instrument. The viewport and tab can suspend it too. */
export function useInstrumentActivity(ref: RefObject<Element | null>, enabled: boolean) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let onscreen = false;
    const update = () => setVisible(onscreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [enabled, ref]);
  return enabled && visible;
}
