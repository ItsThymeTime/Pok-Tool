import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Scroll memory for the device screen (the page has a set height; the screen scrolls).
 * A new page opens at the top, Back/Forward return to where that page was, and a
 * page editing its own search params (same path) doesn't move.
 */
export function useScreenScroll(ref: RefObject<HTMLElement | null>): void {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const navigationTypeRef = useRef(navigationType);
  const currentPath = useRef(pathname);
  const saved = useRef(new Map<string, number>());

  // A layout effect declared first, so the scroll effect below reads this render's value.
  useLayoutEffect(() => {
    navigationTypeRef.current = navigationType;
  });

  // Remember each page's position as it scrolls.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => saved.current.set(currentPath.current, el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [ref]);

  // Only a change of page moves the screen.
  useLayoutEffect(() => {
    const el = ref.current;
    currentPath.current = pathname;
    if (!el) return;
    el.scrollTop = navigationTypeRef.current === 'POP' ? (saved.current.get(pathname) ?? 0) : 0;
  }, [pathname, ref]);
}
