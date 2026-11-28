import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BrandLogo } from '@/components/brand-logo'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import { LOCATIONS } from '@/lib/locations'

type Mode = 'login' | 'register'

export function LoginPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const redirect = params.get('redirect') || '/explore'

  const [mode, setMode] = useState<Mode>('login')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [regLocationKey, setRegLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState<'form' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function finish(promise: Promise<Awaited<ReturnType<typeof api.auth.login>>>) {
    setError(null)
    try {
      const res = await promise
      await signIn(res)
      toast.success(`Welcome, ${res.user.firstName || res.user.fullName.split(' ')[0]}!`, {
        description: 'You are signed in and ready to find or post gigs.',
      })
      navigate(redirect, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setSubmitting(null)
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === 'register') {
      if (!/^(09\d{9}|\+639\d{9})$/.test(phoneNumber)) {
        setError('Invalid phone number. Use 09XXXXXXXXX or +639XXXXXXXXX.')
        setSubmitting(null)
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        setSubmitting(null)
        return
      }
    }
    setSubmitting('form')
    const [regBarangay, regCity] = regLocationKey.split('|')
    void finish(
      mode === 'login'
        ? api.auth.login({ email, password })
        : api.auth.register({ email, password, firstName, lastName, phoneNumber, barangay: regBarangay, city: regCity }),
    )
  }

  return (
    <div className="flex flex-1 flex-col px-5 pt-4 pb-8 bg-background">
      <Link
        to="/explore"
        className="inline-flex w-fit items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Browse as guest
      </Link>

      <div className="mt-8 flex flex-col gap-2">
        <BrandLogo />
        <h1 className="mt-4 text-balance text-3xl leading-tight font-extrabold">
          {mode === 'login' ? 'Raket sa kanto, kita agad.' : 'Gumawa ng account.'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {mode === 'login'
            ? 'Find side-hustles and helpers right in your barangay.'
            : 'Mag-post ng gig o mag-apply sa loob ng isang minuto.'}
        </p>
      </div>

      <div role="tablist" aria-label="Account" className="mt-6 grid grid-cols-2 rounded-xl bg-secondary p-1">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m)
              setError(null)
            }}
            className={cn(
              'h-9 rounded-lg text-sm font-semibold text-muted-foreground transition-colors',
              mode === m && 'bg-card text-foreground shadow-sm',
            )}
          >
            {m === 'login' ? 'Log in' : 'Sign up'}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
        {mode === 'register' ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                minLength={1}
                className="h-11 bg-card"
                placeholder="Jonel"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                minLength={1}
                className="h-11 bg-card"
                placeholder="Maniego"
              />
            </div>
             <div className="flex flex-col gap-1.5">
               <Label htmlFor="phoneNumber">Phone number</Label>
               <Input
                 id="phoneNumber"
                 type="tel"
                 autoComplete="tel"
                 value={phoneNumber}
                 onChange={(e) => setPhoneNumber(e.target.value)}
                 required
                 className="h-11 bg-card"
                 placeholder="09XX XXX XXXX"
               />
             </div>
             <div className="flex flex-col gap-1.5">
               <Label htmlFor="reg-location">Barangay / City</Label>
               <select
                 id="reg-location"
                 value={regLocationKey}
                 onChange={(e) => setRegLocationKey(e.target.value)}
                 required
                 className="h-11 bg-card rounded-lg border border-input px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
               >
                 {LOCATIONS.map((o) => (
                   <option key={`${o.barangay}|${o.city}`} value={`${o.barangay}|${o.city}`}>
                     {`${o.barangay}, ${o.city}`}
                   </option>
                 ))}
               </select>
             </div>
           </>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-11 bg-card"
            placeholder="you@email.com"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="h-11 bg-card pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {mode === 'register' ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                className="h-11 bg-card pr-11"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {confirmPassword && password !== confirmPassword ? (
              <p className="text-xs text-destructive">Passwords do not match.</p>
            ) : null}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="h-12 text-base font-bold" disabled={submitting !== null}>
          {submitting === 'form' ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {mode === 'login' ? 'Log in' : 'Create account'}
        </Button>
      </form>
    </div>
  )
}
