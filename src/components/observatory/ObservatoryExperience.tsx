import { useCallback, useEffect, useRef, useState } from 'react';
import type { ObservatoryEngine } from './ObservatoryEngine';
import type { ObservatoryProject, ObservatoryState } from './types';

interface Props {
  projects: ObservatoryProject[];
  locale: 'en' | 'zh';
  lab?: boolean;
}

const copy = {
  en: {
    title: 'Emerald Nebula Observatory',
    body: 'An interactive field for five projects across product design, installation and real-time media.',
    enter: 'Enter observatory',
    skip: 'View selected work',
    loading: 'Opening the observatory',
    fallback: 'The lightweight view is active on this device.',
  },
  zh: {
    title: '翡翠星云观测站',
    body: '在交互星域中浏览产品设计、互动装置与实时媒体项目。',
    enter: '进入观测站',
    skip: '直接看作品',
    loading: '正在打开观测站',
    fallback: '当前设备已切换为轻量浏览模式。',
  },
};

function canUseWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function ObservatoryExperience({ projects, locale, lab = false }: Props) {
  const [state, setState] = useState<ObservatoryState>('idle');
  const [showFallbackNote, setShowFallbackNote] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ObservatoryEngine | null>(null);
  const cleanupScrollRef = useRef<(() => void) | null>(null);
  const c = copy[locale];
  const gateBody = lab
    ? locale === 'zh'
      ? '用两个项目验证星云、项目核心和滚动镜头。'
      : 'A two-project field for testing the nebula, project cores and scroll camera.'
    : c.body;

  useEffect(() => {
    document.body.classList.toggle('observatory-gated', state === 'idle' || state === 'loading');
    return () => document.body.classList.remove('observatory-gated');
  }, [state]);

  const activateFallback = useCallback(() => {
    cleanupScrollRef.current?.();
    cleanupScrollRef.current = null;
    engineRef.current?.dispose();
    engineRef.current = null;
    document.documentElement.dataset.observatory = 'fallback';
    setState('fallback');
    setShowFallbackNote(true);
  }, []);

  const start = useCallback(async () => {
    if (state === 'loading' || state === 'active') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !canUseWebGL() || !mountRef.current) {
      activateFallback();
      sessionStorage.setItem('observatory-entered', 'fallback');
      return;
    }
    setState('loading');
    document.documentElement.dataset.observatory = 'loading';
    try {
      const [{ createObservatory }, gsapModule, triggerModule] = await Promise.all([
        import('./ObservatoryEngine'),
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (!mountRef.current) return;
      const engine = await createObservatory({ mount: mountRef.current, projects, onFallback: activateFallback });
      engineRef.current = engine;
      const gsap = gsapModule.gsap;
      const ScrollTrigger = triggerModule.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);
      const story = document.querySelector<HTMLElement>('[data-observatory-story]');
      if (story) {
        const trigger = ScrollTrigger.create({
          trigger: story,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.8,
          invalidateOnRefresh: true,
          onUpdate: (self) => engine.setProgress(self.progress),
        });
        engine.setProgress(trigger.progress);
        cleanupScrollRef.current = () => trigger.kill();
      }
      document.documentElement.dataset.observatory = 'active';
      sessionStorage.setItem('observatory-entered', 'active');
      setState('active');
    } catch (error) {
      console.warn('Observatory switched to the lightweight view.', error);
      activateFallback();
    }
  }, [activateFallback, projects, state]);

  const skip = useCallback(() => {
    document.documentElement.dataset.observatory = 'fallback';
    sessionStorage.setItem('observatory-entered', 'fallback');
    setState('fallback');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.requestAnimationFrame(() => document.querySelector('#work')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
  }, []);

  useEffect(() => {
    const stored = sessionStorage.getItem('observatory-entered');
    const shouldStart = stored === 'active' || new URLSearchParams(window.location.search).get('autostart') === '1';
    if (shouldStart) void start();
    else if (stored === 'fallback') {
      document.documentElement.dataset.observatory = 'fallback';
      setState('fallback');
    }
    return () => {
      cleanupScrollRef.current?.();
      engineRef.current?.dispose();
      delete document.documentElement.dataset.observatory;
    };
  }, []);

  useEffect(() => {
    if (state !== 'active') return;
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-observatory-project-link]'));
    const onClick = async (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      const link = event.currentTarget as HTMLAnchorElement;
      const index = Number(link.dataset.projectIndex);
      if (!Number.isFinite(index) || !engineRef.current) return;
      event.preventDefault();
      document.documentElement.classList.add('observatory-is-leaving');
      await engineRef.current.focusProject(index);
      window.location.href = link.href;
    };
    links.forEach((link) => link.addEventListener('click', onClick));
    return () => links.forEach((link) => link.removeEventListener('click', onClick));
  }, [state]);

  return (
    <>
      <div ref={mountRef} className="observatory-webgl" aria-hidden="true" />
      {(state === 'idle' || state === 'loading') && (
        <div className="observatory-gate" role="dialog" aria-modal="true" aria-labelledby="observatory-title">
          <div className="observatory-gate__field" aria-hidden="true"><span /><span /><span /></div>
          <div className="observatory-gate__content">
            {lab && <p className="observatory-gate__lab">Prototype field</p>}
            <h2 id="observatory-title">{c.title}</h2>
            <p>{gateBody}</p>
            <div className="observatory-gate__actions">
              <button type="button" onClick={() => void start()} disabled={state === 'loading'}>
                {state === 'loading' ? c.loading : c.enter}
              </button>
              <button type="button" className="is-secondary" onClick={skip} disabled={state === 'loading'}>{c.skip}</button>
            </div>
          </div>
        </div>
      )}
      {showFallbackNote && (
        <p className="observatory-fallback-note" role="status">
          {c.fallback}
          <button type="button" onClick={() => setShowFallbackNote(false)} aria-label={locale === 'zh' ? '关闭提示' : 'Dismiss message'}>×</button>
        </p>
      )}
      <div className="observatory-transition" aria-hidden="true" />
    </>
  );
}
