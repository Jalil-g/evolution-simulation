import { lazy, Suspense, useEffect, useState } from 'react';

// The Spline runtime is about 4 MB, so it loads after the form is usable and
// only where it will actually animate.
const Spline = lazy(() => import('@splinetool/react-spline'));

const SCENE_URL = 'https://prod.spline.design/bLeBntrIRFvpPDsE/scene.splinecode';

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return undefined;
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Full-screen 3D DNA helix behind the app. Skipped (static backdrop only) for
 * reduced motion, narrow screens and browsers without WebGL.
 */
export default function SceneBackdrop() {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const narrow = useMediaQuery('(max-width: 720px)');
  const [webgl] = useState(hasWebGL);
  const [loaded, setLoaded] = useState(false);
  const showScene = webgl && !reducedMotion && !narrow;

  return (
    <div className="backdrop" aria-hidden="true" data-loaded={showScene && loaded ? 'true' : 'false'}>
      {showScene && (
        <Suspense fallback={null}>
          <Spline className="backdrop-scene" scene={SCENE_URL} onLoad={() => setLoaded(true)} />
        </Suspense>
      )}
      <div className="backdrop-shade" />
    </div>
  );
}
