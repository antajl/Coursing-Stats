import { SEO } from '../../components/SEO'
import { JsonLd, breadcrumbListSchema, itemPageSchema } from '../../components/JsonLd'
import LoadingCard from '../../components/LoadingCard'
import { SectionFooter } from '../../components/SectionFooter'
import { useBreedsFilterAndSort } from './useBreedsFilterAndSort'
import BreedsToolbar from './BreedsToolbar'
import BreedsList from './BreedsList'
import { BreedsFaqSection, BREEDS_FAQS } from './BreedsSpeedOverview'

export default function BreedsDirectory() {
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
    loadMoreRef,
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
    <div className="max-w-full mx-auto pb-4 sm:pb-6 space-y-3 sm:space-y-4">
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

      <BreedsList
        sortedBreeds={sortedBreeds}
        statsMap={statsMap}
        visibleCount={visibleCount}
        sortKey={sortKey}
        setSortKey={setSortKey}
        plaqueTitle={plaqueTitle}
        loadMoreRef={loadMoreRef}
        loading={loading}
      />

      <BreedsFaqSection />

      <SectionFooter
        source="multi"
        disclaimer="Каталог пород и сводные метрики рассчитываются автоматически по результатам соревнований, выставок РКФ и замеров скорости Донино."
      />
    </div>
  )
}
