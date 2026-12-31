import { BrowserRouter as Router, useLocation } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { YandexMetrica } from './components/YandexMetrica'
import { CookieNotice } from './components/CookieNotice'
import { ScrollToHash } from './components/ScrollToHash'
import { QueryProvider } from './lib/query-client'
import Nav from './components/Nav'
import AppRoutes from './AppRoutes'
import { FavoritesProvider } from './contexts/FavoritesContext'
import { ToastProvider } from './components/ToastManager'
import { ErrorBoundary } from './components/ErrorBoundary'
import { WinterSnowCanvas, WinterSnowLedgeLayer } from './components/winter/WinterSnowCanvas'

function RouteErrorBoundary() {
  const location = useLocation()
  return (
    <ErrorBoundary key={location.pathname}>
      <AppRoutes />
    </ErrorBoundary>
  )
}

function App() {
  return (
    <HelmetProvider>
      <QueryProvider>
        <FavoritesProvider>
          <ToastProvider>
            <ErrorBoundary>
              <Router>
                <YandexMetrica />
                <ScrollToHash />
                <a href="#main-content"
                   className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4
                              focus:z-50 focus:px-4 focus:py-2 focus:bg-camel-600 focus:text-white
                              focus:rounded-lg">
                  Перейти к содержимому
                </a>
                <div className="cs-page-shell min-h-screen min-h-dvh flex flex-col">
                  <Nav />
                  <div className="relative">
                    <main id="main-content" className="w-full md:max-w-7xl mx-auto px-2 sm:px-4 md:px-6 lg:px-8 pt-3 pb-5 md:pt-4 flex-1 print:p-0 print:m-0 print:max-w-none">
                      <RouteErrorBoundary />
                    </main>
                    <WinterSnowLedgeLayer />
                  </div>
                </div>
                <WinterSnowCanvas />
                <CookieNotice />
              </Router>
            </ErrorBoundary>
          </ToastProvider>
        </FavoritesProvider>
      </QueryProvider>
    </HelmetProvider>
  )
}

export default App
