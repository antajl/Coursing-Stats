import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { SEO } from '../../components/SEO'
import { JsonLd, breadcrumbListSchema, itemPageSchema } from '../../components/JsonLd'
import LoadingCard from '../../components/LoadingCard'
import ErrorState from '../../components/ErrorState'
import { SectionFooter } from '../../components/SectionFooter'
import { MobileSubNavTabs, type SubNavTabItem } from '../../components/ui/MobileSubNavTabs'
import { DISCLAIMERS } from '../../lib/disclaimers'
import { useBreedsFilterAndSort } from './useBreedsFilterAndSort'
import BreedsToolbar from './BreedsToolbar'
import BreedsList from './BreedsList'
import { BreedsFaqSection, BREEDS_FAQS } from './BreedsSpeedOverview'
import { CORE_BREED_HUBS } from '../../lib/breed-hubs-data'
import BreedsAnalytics from './analytics/BreedsAnalytics'
import { useBreedsTab, type BreedsTabId } from './useBreedsTab'

const BREEDS_TABS: readonly SubNavTabItem<BreedsTabId>[] = [
  { id: 'catalog', label: 'Каталог пород' },
  { id: 'analytics', label: 'Аналитика' },
]

export default function BreedsDirectory() {
  const { activeTab, redirectPath, handleTabChange } = useBreedsTab()
  const [visitedTabs, setVisitedTabs] = useState<Set<BreedsTabId>>(() => new Set([activeTab]))

  useEffect(() => {
    setVisitedTabs((prev) => (prev.has(activeTab) ? prev : new Set(prev).add(activeTab)))
  }, [activeTab])
  const {
    selectedGroup,
    selectedBreed,
    searchQuery,
    setSearchQuery,
    sortKey,
    setSortKey,
    visibleCount,
    isInitialLoad,
    loading,
    hasError,
    retryLoad,
    groupCounts,
    statsMap,
    allBreedKeys,
    sortedGroupKeys,
    mobileBreedList,
    breedCandidates,
    sortedBreeds,
    quickBreedBarValue,
    plaqueTitle,
    handleLoadMore,
    handleSelectGroup,
    handleSelectBreed,
  } = useBreedsFilterAndSort()

  const seoTitle = 'Рейтинг пород собак в бегах и курсинге: скорость (км/ч) и статистика | Курсинг Статс'
  const seoDesc =
    'Рейтинг самых быстрых пород собак по реальным замерам скорости (км/ч) в бегах и курсинге: уиппет, грейхаунд, салюки, РПБ, басенджи, левретка. Статистика забегов с 2015 года.'

  if (redirectPath) {
    return <Navigate to={redirectPath} replace />
  }

  if (isInitialLoad && loading) {
    return <LoadingCard count={8} variant="list" />
  }

  if (hasError) {
    return (
      <ErrorState
        title="Не удалось загрузить данные о породах"
        message="Проверьте подключение к сети и попробуйте обновить раздел."
        onRetry={retryLoad}
      />
    )
  }

  return (
    <div className="max-w-full mx-auto pb-4 sm:pb-6">
      <SEO
        title={seoTitle}
        description={seoDesc}
        canonicalUrl="https://coursing-stats.ru/breeds/"
        keywords="рейтинг собак в бегах, самые быстрые породы собак, породы собак, курсинг породы, бега борзых, уиппет, салюки, рпб, басенджи, бзмп, fci"
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            breadcrumbListSchema([
              { name: 'Главная', url: '/' },
              { name: 'Рейтинг пород', url: '/breeds/' },
            ]),
            itemPageSchema({
              url: 'https://coursing-stats.ru/breeds/',
              name: seoTitle,
              description: seoDesc,
            }),
            {
              '@type': 'FAQPage',
              mainEntity: BREEDS_FAQS.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: f.answer,
                },
              })),
            },
          ],
        }}
      />

      <MobileSubNavTabs
        tabs={BREEDS_TABS}
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Разделы каталога пород"
      />

      <div role="tabpanel" className={activeTab === 'catalog' ? 'animate-fade-in' : 'hidden'}>
        {visitedTabs.has('catalog') && (
          <>
            <div className="mb-2.5 sm:mb-4">
              <BreedsToolbar
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedGroup={selectedGroup}
                handleSelectGroup={handleSelectGroup}
                selectedBreed={selectedBreed}
                handleSelectBreed={handleSelectBreed}
                quickBreedBarValue={quickBreedBarValue}
                groupCounts={groupCounts}
                sortedGroupKeys={sortedGroupKeys}
                mobileBreedList={mobileBreedList}
                breedCandidates={breedCandidates}
                allBreedKeys={allBreedKeys}
              />
            </div>

            <BreedsList
              sortedBreeds={sortedBreeds}
              statsMap={statsMap}
              visibleCount={visibleCount}
              sortKey={sortKey}
              setSortKey={setSortKey}
              plaqueTitle={plaqueTitle}
              onLoadMore={handleLoadMore}
              loading={loading}
            />
          </>
        )}
      </div>

      <div
        role="tabpanel"
        className={
          activeTab === 'analytics'
            ? 'space-y-2.5 sm:space-y-4 animate-fade-in'
            : 'hidden'
        }
      >
        {visitedTabs.has('analytics') && (
          <>
            <BreedsAnalytics breeds={CORE_BREED_HUBS} statsMap={statsMap} />

            <BreedsFaqSection />
          </>
        )}
      </div>

      <SectionFooter
        source="multi"
        disclaimer={DISCLAIMERS.multi}
      />
    </div>
  )
}
