import {
  type FC,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

const maxScale = 2;

const distance = (a: Touch, b: Touch) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

/**
 * 中身を、幅に収まる大きさ（全体表示。等倍が上限）で表示し、2 本指のピンチで、中身だけを拡大縮小する箱。
 * 拡大して幅を超えたときは、箱の中を横にスクロールする。
 */
// 仕様: docs/spec/zoom.md#得点早見表の表
export const PinchZoomBox: FC<{ children?: ReactNode }> = ({ children }) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [available, setAvailable] = useState(0);
  // null は全体表示
  const [userScale, setUserScale] = useState<number | null>(null);

  const fit = natural.w > 0 ? Math.min(1, available / natural.w) : 1;
  const scale = Math.max(fit, userScale ?? fit);

  // 中身の大きさ（拡大縮小の影響を受けない）と、箱の幅を測る
  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (outer === null || inner === null) return;
    const measure = () => {
      setNatural({ w: inner.offsetWidth, h: inner.offsetHeight });
      setAvailable(outer.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // ピンチ。ブラウザの既定の操作を止めるため、passive にしない
  const state = useRef({ fit, scale });
  state.current = { fit, scale };
  useEffect(() => {
    const outer = outerRef.current;
    if (outer === null) return;
    let start: { dist: number; scale: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]];
      if (e.touches.length === 2 && a && b)
        start = { dist: distance(a, b), scale: state.current.scale };
      else start = null;
    };
    const onMove = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]];
      if (start === null || e.touches.length !== 2 || !a || !b) return;
      e.preventDefault();
      const next = Math.min(
        maxScale,
        Math.max(state.current.fit, (start.scale * distance(a, b)) / start.dist)
      );
      const prev = state.current.scale;
      if (next === prev) return;
      // ピンチの中心にある内容が、指の下から動かないようにする
      const rect = outer.getBoundingClientRect();
      const mid = (a.clientX + b.clientX) / 2 - rect.left;
      const contentX = (outer.scrollLeft + mid) / prev;
      state.current.scale = next;
      setUserScale(next);
      requestAnimationFrame(() => {
        outer.scrollLeft = contentX * next - mid;
      });
    };
    const onEnd = () => {
      start = null;
    };
    outer.addEventListener('touchstart', onStart, { passive: true });
    outer.addEventListener('touchmove', onMove, { passive: false });
    outer.addEventListener('touchend', onEnd, { passive: true });
    outer.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      outer.removeEventListener('touchstart', onStart);
      outer.removeEventListener('touchmove', onMove);
      outer.removeEventListener('touchend', onEnd);
      outer.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return (
    <div ref={outerRef} className="overflow-x-auto">
      <div
        style={{
          width: natural.w * scale || undefined,
          height: natural.h * scale || undefined
        }}
      >
        <div
          ref={innerRef}
          className="w-max origin-top-left"
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
