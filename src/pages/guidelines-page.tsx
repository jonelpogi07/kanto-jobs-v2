import { LegalList, LegalPage, LegalSection } from '@/components/legal/legal-page'

export function GuidelinesPage() {
  return (
    <LegalPage title="Community Guidelines">
      <LegalSection heading="Be honest">
        <LegalList
          items={[
            'Post only real gigs, real products, real services and real properties.',
            'Describe the work clearly and set a price you will honour.',
            'Do not use fake photos, fake reviews or a fake profile.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Keep payments clear">
        <LegalList
          items={[
            'Agree on the price in the gig or chat before the work starts.',
            'Pay GigCoins only inside the app top-up flow. Never send money to a person who says they are admin.',
            'Do not ask the other party to move to another app to avoid the record of the deal.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Respect people">
        <LegalList
          items={[
            'No harassment, threats, hate speech or discrimination.',
            'No spam, mass invites or repeated unwanted messages.',
            'Do not share another person’s contact details or home pin without permission.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Meet safely">
        <LegalList
          items={[
            'Meet in a public place for the first time when you can.',
            'Tell someone where you are going and who you will meet.',
            'Chat inside the app until the booking is confirmed.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="What happens when a rule is broken">
        <p>
          Any user can report a profile or a listing and can block another user. Admins review the report. The
          admin can dismiss it, resolve it, or suspend the reported account. A suspended account cannot log in.
          Reports about a gig keep their appeal window; user and listing reports do not.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
