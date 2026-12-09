import { useState } from 'react'
import { SEO } from '../../components/SEO'
import { JsonLd, breadcrumbListSchema, itemPageSchema } from '../../components/JsonLd'
import LoadingCard from '../../components/LoadingCard'
import { SectionFooter } from '../../components/SectionFooter'
import { MobileSubNavTabs, type SubNavTabItem } from '../../components/ui/MobileSubNavTabs'
import { DISCLAIMERS } from '../../lib/disclaimers'
import { useBreedsFilterAndSort } from './useBreedsFilterAndSort'
import BreedsToolbar from './BreedsToolbar'
import BreedsList from './BreedsList'
import { BreedsFaqSection, BREEDS_FAQS } from './BreedsSpeedOverview'

type BreedsTabId = 'catalog' | 'analytics'

const BREEDS_TABS: readonly SubNavTabItem<BreedsTabId>[] = [
  { id: 'catalog', label: 'Каталог пород' },
  { id: 'analytics', label: 'Аналитика' },
]

export default function BreedsDirectory() {
  const [activeTab, setActiveTab] = useState<BreedsTabId>('catalog')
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

  if (isInitialLoad && loading) {
    return <LoadingCard count={8} variant="list" />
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
        onChange={setActiveTab}
        ariaLabel="Разделы каталога пород"
      />

      {activeTab === 'catalog' ? (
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
      ) : (
        <div className="space-y-4">
          <section className="cs-glass-card rounded-2xl border border-old-money-200/90 p-8 sm:p-10 text-center">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-charcoal-900">
              Аналитика по породам
            </h2>
            <p className="mt-2 max-w-md mx-auto text-sm text-charcoal-600">
              Раздел находится в подготовке — здесь появятся сводные графики и сравнительная статистика пород.
            </p>
          </section>

          <BreedsFaqSection />
        </div>
      )}

      <SectionFooter
        source="multi"
        disclaimer={DISCLAIMERS.multi}
      />
    </div>
  )
}
