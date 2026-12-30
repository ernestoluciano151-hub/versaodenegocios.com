import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Header } from '@/components/store/Header'
import { BottomNav } from '@/components/store/BottomNav'
import { Footer } from '@/components/store/Footer'
import { CartDrawer } from '@/components/store/CartDrawer'
import { SearchModal } from '@/components/store/SearchModal'
import { PWAInstaller } from '@/components/store/PWAInstaller'
import { AnalyticsTracker } from '@/components/store/AnalyticsTracker'
import { AffiliateTracker } from '@/components/store/AffiliateTracker'
import { TrackingScripts } from '@/components/store/TrackingScripts'
import { PixelRouteTracker } from '@/components/store/PixelRouteTracker'
import { UserDataSync } from '@/components/store/UserDataSync'
import { TopLoadingBar } from '@/components/store/TopLoadingBar'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = {
  title: { default: 'Produtos electrónicos em Angola', template: '%s | VN Commerce' },
  description: 'Smartphones, computadores, áudio, TV e acessórios importados, com entrega em Luanda.',
  // openGraph vem do layout principal (src/app/layout.tsx) — repeti-lo aqui
  // apagava a imagem de partilha.
}

// Sem isto, páginas que não forçam a sua própria renderização dinâmica
// (ex: /checkout, que é 'use client') ficavam estáticas — a leitura das
// definições de tracking (Meta Pixel, GA4, etc.) ficava congelada no
// estado da base de dados no momento do último build, e activar um pixel
// no admin só teria efeito depois do próximo deploy. Com revalidate,
// a página é regenerada em segundo plano no máximo a cada 60s.
export const revalidate = 60

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const trackingSettings = await prisma.analyticsSettings.findUnique({ where: { id: 'singleton' } }).catch(() => null)

  return (
    <div className="vn-canvas flex flex-col min-h-screen">
      <TrackingScripts settings={trackingSettings} />
      <Suspense fallback={null}>
        <TopLoadingBar />
      </Suspense>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <BottomNav />
      <CartDrawer />
      <SearchModal />
      <PWAInstaller />
      <Suspense fallback={null}>
        <AnalyticsTracker />
      </Suspense>
      <Suspense fallback={null}>
        <AffiliateTracker />
      </Suspense>
      <Suspense fallback={null}>
        <PixelRouteTracker />
      </Suspense>
      <UserDataSync />
    </div>
  )
}
