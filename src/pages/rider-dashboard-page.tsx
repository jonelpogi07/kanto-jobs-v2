import { Navigate } from 'react-router'

/** The rider dashboard lives in Explore → Orders now. */
export function RiderDashboardPage() {
  return <Navigate to="/explore?tab=orders" replace />
}
