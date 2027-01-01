import React, { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import {
  DamageCalculator, EvSpConverter, LazyView, NotFound, OverlayApp, ScanOpponentPage, SpeedTierList,
  TeamDetailPage, TeamsPage, prefetchViews,
} from '@/components/templates/LazyView'
import Layout from '@/components/templates/Layout'
import { FormatProvider } from '@/features/formats/FormatContext'

const App: React.FC = () => {
  // Late enough to stay out of the first screen's way.
  useEffect(() => {
    const timer = setTimeout(prefetchViews, 2500)
    return () => clearTimeout(timer)
  }, [])

  return (
    <FormatProvider>
      <Routes>
        <Route path="/overlay" element={<LazyView><OverlayApp /></LazyView>} />
        <Route path="/" element={<Layout />}>
          <Route index element={<DamageCalculator />} />
          <Route path="teams" element={<TeamsPage />} />
          <Route path="teams/new" element={<TeamsPage />} />
          <Route path="teams/:id" element={<TeamDetailPage />} />
          <Route path="ev-converter" element={<EvSpConverter />} />
          <Route path="speed-tiers" element={<SpeedTierList />} />
          <Route path="scan" element={<ScanOpponentPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </FormatProvider>
  )
}

export default App