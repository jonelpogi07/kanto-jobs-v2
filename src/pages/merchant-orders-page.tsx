import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/app-shell'
import { StoreOrders } from '@/components/explore/mine/store-orders'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function MerchantOrdersPage() {
  useDocumentTitle('Store orders')
  return (
    <>
      <PageHeader title="Store orders" action={<Link to="/merchant-dashboard" className="text-xs font-semibold text-[var(--accent-ink)]">Dashboard</Link>} />
      <main className="flex-1 px-4 py-4">
        <StoreOrders />
      </main>
    </>
  )
}
