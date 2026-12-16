import { LegalList, LegalPage, LegalSection } from '@/components/legal/legal-page'
import { SUPPORT_EMAIL } from '@/lib/legal'

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <LegalSection heading="Your rights under RA 10173">
        <p>
          This policy follows the Data Privacy Act of 2012 (Republic Act No. 10173). You have the right to be
          informed, to object, to access, to correct, to erase or block, and to complain to the National Privacy
          Commission. You can download a copy of your data and delete your account from the Profile page.
        </p>
      </LegalSection>

      <LegalSection heading="What we collect">
        <LegalList
          items={[
            'Profile details: name, email, phone number, barangay and city, photo and bio.',
            'Your home pin and the location of gigs, orders and bookings you post or accept.',
            'Voice input: when you use voice-to-gig, your speech is turned into text to fill the gig form.',
            'Documents you upload, such as a driver licence or permit, when you apply as a partner.',
            'Messages you send in gig chats and the reports and appeals you file.',
            'GigCoin activity and receipts: top-ups, proof of payment, post costs and service fees.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Who can see it">
        <LegalList
          items={[
            'Other users see your public profile: name, photo, barangay, city, rating and services. They do not see your email, phone or home pin.',
            'Contact details are shared with the other party of a gig only after the client unlocks screening or the booking is accepted.',
            'Admins see account details, documents, reports and top-up proofs to moderate the platform.',
            'We do not sell your data and we do not show it to advertisers.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <p>
          Your data stays while your account exists. When you delete your account, we remove your photo, phone,
          email, home pin, bio and push subscriptions, and the account shows only the name "Deleted user".
          Ledger entries, orders, bookings and reports stay, because they are financial and safety records. Open
          gigs, orders, bookings and reports must be settled before you can delete the account. Your shop, service,
          property and driver listings are turned off.
        </p>
      </LegalSection>

      <LegalSection heading="Your choices">
        <LegalList
          items={[
            'Download my data: your Profile page gives you a JSON file with your account data.',
            'Delete account: your Profile page erases and disables the account after you type your password.',
            'Report or block: use the report and block buttons to stop contact from another user.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="Contact">
        <p>
          For privacy requests, write to{' '}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
