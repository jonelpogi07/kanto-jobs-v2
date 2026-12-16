import { LegalList, LegalPage, LegalSection } from '@/components/legal/legal-page'
import { SUPPORT_EMAIL } from '@/lib/legal'

export function RefundsPage() {
  return (
    <LegalPage title="Refund Policy">
      <LegalSection heading="GigCoins are not refundable">
        <p>
          GigCoins are prepaid credits. Top-ups and purchased GigCoins cannot be refunded and cannot be cashed
          out, converted to pesos, or transferred to another account. This rule is a business decision of the
          owner and applies to every top-up.
        </p>
      </LegalSection>

      <LegalSection heading="Post costs and completion fees">
        <LegalList
          items={[
            'GigCoins spent to post a gig are not returned, even if the gig is cancelled.',
            'Service fees charged in GigCoins to a store, service provider or property host on completion are not returned. A fee on cancelled work that was never charged is not taken. The booking fee charged to a gigster after a direct booking is not returned.',
            'If a partner or gigster has fewer GigCoins than the fee, the balance is reduced to zero. The shortfall is logged for admin review and is not collected as debt.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Unused balance">
        <p>
          If you delete your account while you still hold GigCoins, you must confirm that you give them up. Because
          GigCoins cannot be refunded or cashed out, an unused balance has no peso value and is not paid out.
        </p>
      </LegalSection>

      <LegalSection heading="Cancellations, no-shows and orders">
        <LegalList
          items={[
            'A cancelled gig stays cancelled. The post cost is not returned.',
            'A no-show or a cancelled booking can be reported. An admin reviews the report and the appeal.',
            'For store orders paid through GCash, a refund is a separate manual GCash transfer made by an admin. Contact support with your order reference number.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Disputes">
        <p>
          If you think a charge is wrong, write to{' '}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your account email, the
          gig or order number, and what happened. An admin will review it.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
