import { Navigate, useSearchParams } from 'react-router'
import { myGigsRedirectPath } from '@/lib/explore-pills'

/** My Gigs moved into Explore; old links and bookmarks land on the matching pill. */
export function MyGigsRedirect() {
  const [searchParams] = useSearchParams()
  return <Navigate replace to={myGigsRedirectPath(searchParams)} />
}
