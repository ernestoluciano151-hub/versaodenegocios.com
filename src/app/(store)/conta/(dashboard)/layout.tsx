import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCustomerSession } from '@/lib/customer-auth'
import { CustomerSidebar } from '@/components/store/CustomerSidebar'
import { CustomerMobileDrawer } from '@/components/store/CustomerMobileDrawer'

export const metadata: Metadata = { title: 'A minha conta', robots: { index: false, follow: false } }

export default async function ContaDashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession()
  if (!session) redirect('/conta/login')

  const customer = { name: session.name, email: session.email, image: session.image }

  return (
    <>
      <CustomerMobileDrawer customer={customer} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          <CustomerSidebar customer={customer} />
          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </div>
    </>
  )
}
