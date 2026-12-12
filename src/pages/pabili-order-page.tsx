import { RiderOrderPage } from '@/components/rider-order/rider-order-page'

/** Client view of a Pabili order. */
export function PabiliOrderPage() {
  return (
    <RiderOrderPage
      kind="PABILI"
      title="Your Pabili"
      backPath="/explore?tab=tricycle"
    />
  )
}
