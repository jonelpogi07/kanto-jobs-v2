import { Link } from 'react-router'
import { Home, Search } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function NotFound() {
  useDocumentTitle('Page Not Found')

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-4xl font-extrabold">404</h1>
      <p className="text-lg font-semibold">Page not found</p>
      <p className="text-sm text-muted-foreground max-w-xs">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="flex gap-3 mt-2">
        <Link to="/explore" className={buttonVariants({ variant: 'default' })}>
          <Search className="size-4 mr-2" aria-hidden="true" />
          Explore Gigs
        </Link>
        <Link to="/" className={buttonVariants({ variant: 'outline' })}>
          <Home className="size-4 mr-2" aria-hidden="true" />
          Go Home
        </Link>
      </div>
    </div>
  )
}