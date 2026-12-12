import { RiderOrderPage } from '@/components/rider-order/rider-order-page'

/** Client view of a Delivery order. */
export function MerchantOrderPage() {
  return (
    <RiderOrderPage
      kind="DELIVERY"
      title="Your order"
      backPath="/explore?tab=merchant&pill=mine"
    />
  )
}
