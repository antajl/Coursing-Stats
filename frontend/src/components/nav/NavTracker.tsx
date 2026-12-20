import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RotateCw, User, LogIn, ArrowLeft } from 'lucide-react';
import type { TrackerTab } from '../../pages/Tracker/trackerTypes';
import { useSeasonalTheme } from '../../lib/seasonalTheme';

interface NavTrackerProps {
  activeTab: TrackerTab;
  onSelectTab: (tab: TrackerTab) => void;
  competitionsCount: number;
  isLive: boolean;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenAuth: () => void;
}

export function NavTracker({
  activeTab,
  onSelectTab,
  competitionsCount,
  isLive,
  onRefresh,
  isRefreshing,
  onOpenAuth,
}: NavTrackerProps) {
  const [cooldown, setCooldown] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const last = localStorage.getItem('cs_rkf_last_sync_timestamp');
    if (!last) return 0;
    const elapsed = Math.floor((Date.now() - Number(last)) / 1000);
    return elapsed < 60 ? 60 - elapsed : 0;
  });

  const [lastSyncStr, setLastSyncStr] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const last = localStorage.getItem('cs_rkf_last_sync_timestamp');
    if (!last) return null;
    const d = new Date(Number(last));
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!isRefreshing) {
      const last = localStorage.getItem('cs_rkf_last_sync');
      if (last) {
        const d = new Date(Number(last));
        setLastSyncStr(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
      }
    }
  }, [isRefreshing]);

  const handleTriggerRefresh = () => {
    if (cooldown > 0 || isRefreshing) return;
    onRefresh();

    const now = Date.now();
    localStorage.setItem('cs_rkf_last_sync_timestamp', String(now));
    const d = new Date(now);
    setLastSyncStr(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setCooldown(60);
  };

  const activeSync = isRefreshing;
  const { brandLogoUrl } = useSeasonalTheme();

  return (
    <div className="flex relative h-14 sm:h-16 w-full items-center justify-between px-2 sm:px-3 lg:px-4 gap-1.5 sm:gap-2">
      {/* 1. Left: Brand Logo (full wordmark on mobile & xl+, compact badge on md-lg) */}
      <Link
        to="/tracker"
        className="flex min-w-0 shrink items-center transition-[transform,opacity] duration-300 hover:opacity-90 active:scale-95"
        aria-label="Главная страница РКФ Трекер"
        title="РКФ Трекер"
      >
        <img
          src={brandLogoUrl('full')}
          width={348}
          height={62}
          alt="Курсинг Статс"
          className="block sm:hidden xl:block h-7 sm:h-[52px] xl:h-[55px] 2xl:h-[58px] w-auto"
          style={{ objectFit: 'contain' }}
          loading="eager"
          decoding="async"
        />
        <img
          src={brandLogoUrl('badge')}
          width={60}
          height={62}
          alt="Курсинг Статс"
          className="hidden sm:block xl:hidden h-[46px] w-auto drop-shadow-xs"
          style={{ objectFit: 'contain' }}
          loading="eager"
          decoding="async"
        />
      </Link>

      {/* 2. Center: Two Navigation Tabs (desktop only, synchronized with page) */}
      <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 items-center gap-1">
        <button
          type="button"
          onClick={() => onSelectTab('applications')}
          className={`group relative flex shrink-0 items-center whitespace-nowrap py-2 px-3 text-xs lg:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
            activeTab === 'applications' ? 'text-camel-800' : 'text-charcoal-700 hover:text-charcoal-900'
          }`}
        >
          <span>Заявки на титулы</span>
          <span
            className={`pointer-events-none absolute bottom-0 left-0 h-0.5 bg-camel-600 transition-[width] duration-300 ease-out ${
              activeTab === 'applications' ? 'w-full' : 'w-0 group-hover:w-full'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('competitions')}
          className={`group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap py-2 px-3 text-xs lg:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
            activeTab === 'competitions' ? 'text-camel-800' : 'text-charcoal-700 hover:text-charcoal-900'
          }`}
        >
          <span>Соревнования РКФ</span>
          <span className="text-[11px] font-mono opacity-80">{competitionsCount}</span>
          <span
            className={`pointer-events-none absolute bottom-0 left-0 h-0.5 bg-camel-600 transition-[width] duration-300 ease-out ${
              activeTab === 'competitions' ? 'w-full' : 'w-0 group-hover:w-full'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('apps')}
          className={`group relative flex shrink-0 items-center whitespace-nowrap py-2 px-3 text-xs lg:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
            activeTab === 'apps' ? 'text-camel-800' : 'text-charcoal-700 hover:text-charcoal-900'
          }`}
        >
          <span>Приложения и бот</span>
          <span
            className={`pointer-events-none absolute bottom-0 left-0 h-0.5 bg-camel-600 transition-[width] duration-300 ease-out ${
              activeTab === 'apps' ? 'w-full' : 'w-0 group-hover:w-full'
            }`}
          />
        </button>
      </div>

      {/* 3. Right: Site link, Auth/Account, and Adjacent Synchronization Block */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2 lg:gap-2.5">
        <Link
          to="/"
          className="cs-glass-pill inline-flex items-center justify-center gap-1 h-8 sm:h-9 px-2 sm:px-2.5 rounded-full text-charcoal-700 hover:text-charcoal-900 hover:border-camel-300 text-[11.5px] sm:text-xs font-semibold transition-[transform,color,background-color,border-color] shrink-0 active:scale-95 no-underline"
          title="Вернуться на основной портал CoursingStats"
          aria-label="На основной сайт"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-camel-700" />
          <span>Сайт</span>
        </Link>
        {/* Account / Login Management Button */}
        <button
          type="button"
          onClick={onOpenAuth}
          className="cs-glass-pill flex items-center justify-center gap-1 sm:gap-1.5 h-8 sm:h-9 px-2 sm:px-3 rounded-full text-charcoal-700 hover:text-charcoal-900 hover:border-camel-300 text-[11.5px] sm:text-xs font-semibold transition-[transform,color,background-color,border-color] shrink-0 active:scale-95 cursor-pointer"
          title={isLive ? 'Управление аккаунтом РКФ Онлайн' : 'Войти в личный кабинет РКФ Онлайн'}
        >
          <span
            className={`sm:hidden w-2 h-2 rounded-full shrink-0 ${
              !isLive ? 'bg-charcoal-400' : activeSync ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
            }`}
          />
          {isLive ? (
            <>
              <User className="w-3.5 h-3.5 text-camel-700" />
              <span className="hidden sm:inline">Аккаунт</span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5 text-camel-700" />
              <span>Войти</span>
            </>
          )}
        </button>

        {/* Consolidated Synchronization Block: Status Badge + Refresh Button adjacent */}
        <div className="flex items-center gap-1.5 sm:pl-1.5 sm:border-l sm:border-old-money-200/60">
          {/* Status Indicator with dynamic Dot and Last Sync Time */}
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream-100 text-[11.5px] text-charcoal-700 border border-old-money-200/60 shadow-2xs">
            <span
              className={`w-2 h-2 rounded-full transition-colors ${
                !isLive
                  ? 'bg-charcoal-400'
                  : activeSync
                  ? 'bg-amber-500 animate-pulse ring-2 ring-amber-500/20'
                  : 'bg-emerald-500 ring-2 ring-emerald-500/20'
              }`}
            />
            <span className="font-medium">
              {!isLive
                ? 'Не подключен'
                : activeSync
                ? 'Синхронизация...'
                : 'РКФ Онлайн'}
            </span>
            {isLive && lastSyncStr && !activeSync && (
              <span className="text-[10.5px] font-mono text-charcoal-500 opacity-90 pl-0.5">
                {lastSyncStr}
              </span>
            )}
          </div>

          {/* Smart Refresh Button (Matches Extension Behavior with Cooldown) */}
          <button
            type="button"
            onClick={handleTriggerRefresh}
            disabled={activeSync || cooldown > 0}
            className="cs-glass-pill flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:h-9 sm:px-3 rounded-full text-charcoal-700 hover:text-charcoal-900 hover:border-camel-300 text-xs font-semibold transition-[transform,opacity,color,background-color,border-color] shrink-0 active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
            title={
              cooldown > 0
                ? `Повторное обновление будет доступно через ${cooldown} сек.`
                : 'Синхронизировать данные с РКФ Онлайн'
            }
            aria-label="Синхронизировать"
          >
            <RotateCw
              className={`w-3.5 h-3.5 text-camel-700 transition-transform ${
                activeSync ? 'animate-spin' : 'group-hover:rotate-45'
              }`}
            />
            <span className="hidden sm:inline">
              {activeSync ? 'Запрос...' : cooldown > 0 ? `${cooldown} сек...` : 'Обновить'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
