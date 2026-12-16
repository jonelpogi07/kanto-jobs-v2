import { LegalList, LegalPage, LegalSection } from '@/components/legal/legal-page'
import { SUPPORT_EMAIL } from '@/lib/legal'

export function TermsPage() {
  return (
    <LegalPage title="Terms of Use">
      <LegalSection heading="What Kanto-Jobs is">
        <p>
          Kanto-Jobs is a marketplace for barangay gigs. It connects people who need help with people who can do
          the work. Kanto-Jobs is not the employer, and it is not a party to the work agreement. The client and
          the gigster agree on the job, the price and the schedule themselves.
        </p>
      </LegalSection>

      <LegalSection heading="Your account">
        <LegalList
          items={[
            'You need a real email address and a valid phone number to sign up.',
            'You must be 18 years old or older to use the service.',
            'You are responsible for what happens under your account. Do not share your password.',
            'You can delete your account at any time from your Profile page.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="GigCoins">
        <LegalList
          items={[
            'GigCoins are prepaid credits inside the app. They are not money and they have no cash value.',
            'Posting a gig costs GigCoins. The cost is shown before you confirm the post.',
            'A store, service provider or property host sets its own prices. When you pay through Kanto, the receipt shows the price plus a service fee (10% by default, rounded up to the nearest peso). You pay that total to the partner. When the order, job or stay is completed, the partner pays the same service fee to Kanto in GigCoins. A gigster who is booked directly still pays a flat booking fee in GigCoins after the gig is completed; the person who books pays nothing extra.',
            'If a partner or gigster has fewer GigCoins than the fee, their balance is reduced to zero and the shortfall is logged for admin review.',
            'GigCoins cannot be refunded or cashed out. See the Refund Policy for the full rule.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Gigs, cancellations and no-shows">
        <p>
          A client can cancel an open gig. Do not mark a gig complete until the work is really finished. If the
          other party does not show up, you can report a no-show from the gig or order screen. The reported party
          can answer with an appeal within the window that the app shows.
        </p>
      </LegalSection>

      <LegalSection heading="Reports, blocks and enforcement">
        <p>
          You can report a user or a listing and you can block a user. Blocked users cannot apply to your gigs,
          appear in your feed, or send you new messages. Admins review reports. An admin may dismiss a report,
          resolve it, or suspend the reported account. See the Community Guidelines for the rules we enforce.
        </p>
      </LegalSection>

      <LegalSection heading="Changes to these terms">
        <p>
          We may change these terms. When we publish a new version, the app asks you to accept it before you
          continue. If you do not agree, stop using the service and delete your account.
        </p>
      </LegalSection>

      <LegalSection heading="Contact">
        <p>
          Write to <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> for any question about
          these terms.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
