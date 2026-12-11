import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ME_KEY, useAuth } from '@/lib/auth'
import { LEGAL_LINKS, LEGAL_VERSION } from '@/lib/legal'
import { api } from '@/services/api'
import { tokenStorage } from '@/services/token'
import { useSWRConfig } from 'swr'

/**
 * Blocks the app until a signed-in user accepts the current legal version.
 * Existing accounts have no stored version, so they see this once after the update.
 */
export function TermsGate() {
  const { user, isAuthenticated, signOut } = useAuth()
  const { mutate } = useSWRConfig()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { pathname } = useLocation()
  // The legal pages must stay readable, or the user would have to agree to text they cannot open.
  const onLegalPage = LEGAL_LINKS.some((l) => l.to === pathname)

  if (onLegalPage || !isAuthenticated || !user || user.role === 'ADMIN' || user.acceptedTermsVersion === LEGAL_VERSION) {
    return null
  }

  async function accept() {
    setSaving(true)
    setError(null)
    try {
      const updated = await api.users.acceptTerms(LEGAL_VERSION)
      await mutate([ME_KEY, tokenStorage.get()], updated, { revalidate: false })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your acceptance. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>We updated our Terms and Privacy Policy</DialogTitle>
          <DialogDescription>
            Please read and accept the new version to keep using Kanto-Jobs. Links:{' '}
            <Link to="/terms">Terms</Link>, <Link to="/privacy">Privacy</Link>,{' '}
            <Link to="/guidelines">Guidelines</Link>, <Link to="/refunds">Refunds</Link>.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" className="h-11" onClick={signOut} disabled={saving}>
            Log out
          </Button>
          <Button type="button" className="h-11 font-bold" onClick={accept} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            I agree
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
