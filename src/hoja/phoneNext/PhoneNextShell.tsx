import { Suspense, lazy, useEffect, useRef, type ReactNode } from 'react';
import { bi, tx, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { LANG_NAMES, type Route } from '../shell/routeCore';
import { prefetchCv } from '../shell/prefetch';
import type { Light } from '../table/types';
import { TabIcon, UvIcon } from './icons';
import {
  APP_TABS,
  type AppLocation,
  type AppTab,
  type ProfileFilter,
  type TravelView,
  type WorkCategory,
} from './navigation';
import { HomeTab } from './tabs/HomeTab';
import { ProfileTab } from './tabs/ProfileTab';
import { WorkTab } from './tabs/WorkTab';
import { MoreTab } from './tabs/MoreTab';
import './phoneNext.css';

let travelPromise: Promise<typeof import('./tabs/TravelTab')> | null = null;
export function prefetchTravelTab() {
  travelPromise ??= import('./tabs/TravelTab');
  return travelPromise;
}
const TravelTab = lazy(() => prefetchTravelTab().then((m) => ({ default: m.TravelTab })));

export type PhoneNextShellProps = {
  route: Route;
  location: AppLocation;
  lang: Lang;
  light: Light;
  reduced: boolean;
  reading: boolean;
  contained?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onProfileFilter: (filter: ProfileFilter) => void;
  onWorkCategory: (category: WorkCategory) => void;
  onTravelView: (view: TravelView) => void;
  onJump: (target: Partial<AppLocation>) => void;
  onOpenCv: () => void;
  onRead: (face: RectoFaceId, slug: string) => void;
  onReadStamp: (slug: string) => void;
  onSetLang: (lang: Lang) => void;
  onToggleUv: () => void;
  overlay?: ReactNode;
};

export function PhoneNextShell({
  route,
  location,
  lang,
  light,
  reduced,
  reading,
  contained = false,
  onSelectTab,
  onProfileFilter,
  onWorkCategory,
  onTravelView,
  onJump,
  onOpenCv,
  onRead,
  onReadStamp,
  onSetLang,
  onToggleUv,
  overlay,
}: PhoneNextShellProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrollMemory = useRef<Partial<Record<AppTab, number>>>({});
  const lastTab = useRef<AppTab>(location.tab);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (lastTab.current !== location.tab) {
      lastTab.current = location.tab;
      const saved = scrollMemory.current[location.tab] ?? 0;
      el.scrollTo({ top: saved, behavior: 'instant' });
    }
  }, [location.tab]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (el) scrollMemory.current[location.tab] = el.scrollTop;
  };

  const handleTabPress = (tab: AppTab) => {
    if (tab === location.tab) {
      scrollMemory.current[tab] = 0;
      scrollerRef.current?.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
      return;
    }
    if (tab === 'viajes') void prefetchTravelTab();
    onSelectTab(tab);
  };

  const es = lang === 'es';
  const nextLang: Lang = es ? 'en' : 'es';
  const activeTabDef = APP_TABS.find((t) => t.id === location.tab) ?? APP_TABS[0];
  const inert = reading || route.kind === 'cv';

  return (
    <div
      className="ma-shell"
      data-light={light}
      data-contained={contained ? '' : undefined}
      data-tab={location.tab}
    >
      <header className="ma-topbar" inert={inert}>
        {location.tab === 'inicio' ? (
          <button
            type="button"
            className="ma-brand"
            onClick={() => handleTabPress('inicio')}
            aria-label={tx(bi('Alejandro Treny Ortega — volver arriba', 'Alejandro Treny Ortega — scroll to top'), lang)}
          >
            <span className="ma-brand-dot" aria-hidden="true" />
            <span>Alejandro Treny Ortega</span>
          </button>
        ) : (
          <button
            type="button"
            className="ma-topbar-title"
            onClick={() => handleTabPress(location.tab)}
            aria-label={tx(bi('Volver arriba', 'Scroll to top'), lang)}
          >
            <strong>{tx(activeTabDef.label, lang)}</strong>
            <span className="ma-topbar-sub">Alejandro Treny</span>
          </button>
        )}

        <div className="ma-top-actions">
          <button
            type="button"
            className="ma-chip-btn ma-chip-btn--cv"
            aria-current={route.kind === 'cv' ? 'page' : undefined}
            onPointerEnter={prefetchCv}
            onTouchStart={prefetchCv}
            onClick={onOpenCv}
          >
            CV
          </button>
          <button
            type="button"
            className="ma-chip-btn ma-chip-btn--uv"
            aria-pressed={light === 'uv'}
            aria-label={tx(bi('Modo ultravioleta', 'Ultraviolet mode'), lang)}
            onClick={onToggleUv}
          >
            <UvIcon on={light === 'uv'} />
            <span>UV</span>
          </button>
          <button
            type="button"
            className="ma-chip-btn ma-chip-btn--lang"
            lang={nextLang}
            aria-label={es ? `Cambiar a ${LANG_NAMES.en}` : `Switch to ${LANG_NAMES.es}`}
            onClick={() => onSetLang(nextLang)}
          >
            {es ? 'EN' : 'ES'}
          </button>
        </div>
      </header>

      <div
        ref={scrollerRef}
        className="ma-scroll"
        inert={inert}
        data-native-scroll=""
        onScroll={handleScroll}
      >
        <div
          key={location.tab}
          className="ma-view"
          data-animate={reduced ? undefined : ''}
          lang={lang}
        >
          {location.tab === 'inicio' && (
            <HomeTab
              lang={lang}
              light={light}
              reduced={reduced}
              onRead={onRead}
              onOpenCv={onOpenCv}
              onJump={onJump}
            />
          )}
          {location.tab === 'perfil' && (
            <ProfileTab
              filter={location.profileFilter}
              lang={lang}
              light={light}
              onFilter={onProfileFilter}
              onRead={onRead}
            />
          )}
          {location.tab === 'obra' && (
            <WorkTab
              category={location.workCategory}
              lang={lang}
              light={light}
              onCategory={onWorkCategory}
              onRead={onRead}
            />
          )}
          {location.tab === 'viajes' && (
            <Suspense
              fallback={
                <div className="ma-loading" aria-live="polite">
                  <span>{tx(bi('Cargando mapa y viajes…', 'Loading map and travels…'), lang)}</span>
                </div>
              }
            >
              <TravelTab
                view={location.travelView}
                lang={lang}
                light={light}
                onView={onTravelView}
                onReadStamp={onReadStamp}
              />
            </Suspense>
          )}
          {location.tab === 'mas' && (
            <MoreTab
              lang={lang}
              light={light}
              onRead={onRead}
              onOpenCv={onOpenCv}
              onToggleUv={onToggleUv}
            />
          )}
        </div>
      </div>

      <nav className="ma-tabbar" inert={inert} aria-label={tx(bi('Navegación principal', 'Main navigation'), lang)}>
        {APP_TABS.map((tab) => {
          const active = tab.id === location.tab;
          return (
            <button
              key={tab.id}
              type="button"
              className="ma-tab"
              aria-current={active ? 'page' : undefined}
              onPointerEnter={tab.id === 'viajes' ? () => { void prefetchTravelTab(); } : undefined}
              onClick={() => handleTabPress(tab.id)}
            >
              <span className="ma-tab-pill">
                <TabIcon tab={tab.id} active={active} />
              </span>
              <span className="ma-tab-label">{tx(tab.label, lang)}</span>
            </button>
          );
        })}
      </nav>

      {overlay}
    </div>
  );
}
