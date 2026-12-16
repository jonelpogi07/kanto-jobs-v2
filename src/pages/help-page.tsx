import { LegalPage, LegalSection } from '@/components/legal/legal-page'
import { SUPPORT_EMAIL } from '@/lib/legal'

const FAQ: { question: string; answer: React.ReactNode }[] = [
  {
    question: 'How do GigCoins work?',
    answer: (
      <p>
        GigCoins are prepaid credits. You top up with GCash and an admin approves the payment. Posting a gig costs
        GigCoins. Stores, properties and service providers pay a service fee in GigCoins when a job or stay is completed, and a gigster who is booked directly pays a flat booking fee after the gig is completed. GigCoins cannot be
        refunded or cashed out.
      </p>
    ),
  },
  {
    question: 'What is the service fee?',
    answer: (
      <p>
        The service fee is Kanto's fee for running the app. It is 10% of the item subtotal, service rate or stay
        total, rounded up to the nearest peso, and shown on your receipt before you pay. The store, provider or host
        receives your total and is charged the same amount in GigCoins when the work is completed.
      </p>
    ),
  },
  {
    question: 'How do I cancel a gig or an order?',
    answer: (
      <p>
        Open the gig or order and tap Cancel. A cancelled gig stays cancelled and its post cost is not returned.
        Store orders that were already paid are refunded by an admin through GCash.
      </p>
    ),
  },
  {
    question: 'What if the other person does not show up?',
    answer: (
      <p>
        Use Report no-show on the gig or order. The other party can answer with an appeal inside the window the
        app shows. An admin decides the result.
      </p>
    ),
  },
  {
    question: 'How do disputes and appeals work?',
    answer: (
      <p>
        A dispute is a report tied to a gig. The reported party can file one appeal with evidence. An admin reviews
        both sides and closes the report. User and listing reports are decided by the admin and have no appeal.
      </p>
    ),
  },
  {
    question: 'How do I delete my account?',
    answer: (
      <p>
        Go to Profile, then Account, then Delete account. Type your password to confirm. You must have no
        open gig, order, booking, report or appeal. Any GigCoins left are given up, and you confirm this in the dialog. The account is erased and disabled; ledger and
        safety records stay.
      </p>
    ),
  },
  {
    question: 'How do reporting and blocking work?',
    answer: (
      <p>
        Tap Report on a profile or a listing and pick a reason. Tap Block user to stop all new contact: their gigs
        stay out of your feed, you cannot apply to their gigs and they cannot send you new messages. Manage
        blocked users from your Profile page.
      </p>
    ),
  },
]

export function HelpPage() {
  return (
    <LegalPage title="Help">
      <LegalSection heading="Frequently asked questions">
        <div className="flex flex-col gap-2">
          {FAQ.map((item) => (
            <details key={item.question} className="rounded-xl border border-border bg-card px-3 py-2">
              <summary className="cursor-pointer text-sm font-semibold">{item.question}</summary>
              <div className="pt-2 text-sm text-muted-foreground">{item.answer}</div>
            </details>
          ))}
        </div>
      </LegalSection>
      <LegalSection heading="Still need help?">
        <p>
          Email{' '}
          <a className="font-semibold underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your account
          email and the gig or order number.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
