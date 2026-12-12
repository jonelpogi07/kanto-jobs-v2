import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from '@/components/layout/app-shell'
import { AdminOnly, NonAdminOnly, RedirectIfAuthed, RequireAuth } from '@/components/require-auth'
import { AdminPage } from '@/pages/admin-page'
import { ChatPage } from '@/pages/chat-page'
import { ExplorePage } from '@/pages/explore-page'
import { JobDetailsPage } from '@/pages/job-details-page'
import { LoginPage } from '@/pages/login-page'
import { MerchantDetailPage } from '@/pages/merchant-detail-page'
import { MerchantDashboardPage } from '@/pages/merchant-dashboard-page'
import { MessagesPage } from '@/pages/messages-page'
import { NotificationsPage } from '@/pages/notifications-page'
import { MyGigsRedirect } from '@/pages/my-gigs-redirect'
import { EditJobPage } from '@/pages/edit-job-page'
import { ProfilePage } from '@/pages/profile-page'
import { MerchantOrderPage } from '@/pages/merchant-order-page'
import { PabiliOrderPage } from '@/pages/pabili-order-page'
import { RiderDashboardPage } from '@/pages/rider-dashboard-page'
import { MerchantOrdersPage } from '@/pages/merchant-orders-page'
import { TopUpPage } from '@/pages/top-up-page'
import { ServiceDetailPage } from '@/pages/service-detail-page'
import { PropertyDetailPage } from '@/pages/property-detail-page'
import { PropertyDashboardPage } from '@/pages/property-dashboard-page'
import { ServiceDashboardPage } from '@/pages/service-dashboard-page'
import { TricycleDriverPage } from '@/pages/tricycle-driver-page'
import { TodaDashboardPage } from '@/pages/toda-dashboard-page'
import { NotFound } from '@/pages/not-found-page'
import { TermsPage } from '@/pages/terms-page'
import { PrivacyPage } from '@/pages/privacy-page'
import { GuidelinesPage } from '@/pages/guidelines-page'
import { RefundsPage } from '@/pages/refunds-page'
import { HelpPage } from '@/pages/help-page'
import { usePreventZoom } from '@/hooks/use-prevent-zoom'

const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <div className="min-h-dvh bg-background sm:py-6">
        <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:min-h-[calc(100dvh-3rem)] sm:rounded-[2rem] sm:border sm:border-border sm:shadow-xl">
          <RedirectIfAuthed to="/explore">
            <LoginPage />
          </RedirectIfAuthed>
        </div>
      </div>
    ),
  },
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/explore" replace /> },
      { path: '/orders/:id', element: <RequireAuth title="Log in to see your order"><NonAdminOnly><MerchantOrderPage /></NonAdminOnly></RequireAuth> },
      { path: '/pabili/:id', element: <RequireAuth title="Log in to see your Pabili"><NonAdminOnly><PabiliOrderPage /></NonAdminOnly></RequireAuth> },
      { path: '/rider', element: <RequireAuth title="Log in to ride with Kanto"><NonAdminOnly><RiderDashboardPage /></NonAdminOnly></RequireAuth> },
      { path: '/merchants/:id', element: <NonAdminOnly><MerchantDetailPage /></NonAdminOnly> },
      { path: '/services/:id', element: <NonAdminOnly><ServiceDetailPage /></NonAdminOnly> },
      { path: '/properties/:id', element: <NonAdminOnly><PropertyDetailPage /></NonAdminOnly> },
      {
        path: '/merchant-orders',
        element: (
          <RequireAuth title="Log in to see your store orders">
            <NonAdminOnly>
              <MerchantOrdersPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/merchant-dashboard',
        element: (
          <RequireAuth title="Log in to manage your merchant profile">
            <NonAdminOnly>
              <MerchantDashboardPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/service-dashboard',
        element: (
          <RequireAuth title="Log in to manage your service profile">
            <NonAdminOnly>
              <ServiceDashboardPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/property-dashboard',
        element: (
          <RequireAuth title="Log in to manage your properties">
            <NonAdminOnly>
              <PropertyDashboardPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/tricycle-driver',
        element: (
          <RequireAuth title="Log in to become a Partner Tricycle">
            <NonAdminOnly>
              <TricycleDriverPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/toda-dashboard',
        element: (
          <RequireAuth title="Log in to manage your TODA">
            <NonAdminOnly>
              <TodaDashboardPage />
            </NonAdminOnly>
          </RequireAuth>
        ),
      },
      {
        path: '/explore',
        element: (
          <NonAdminOnly>
            <ExplorePage />
          </NonAdminOnly>
        ),
      },
      // Public legal pages: readable while logged out, so they are not wrapped in RequireAuth.
      { path: '/terms', element: <TermsPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/guidelines', element: <GuidelinesPage /> },
      { path: '/refunds', element: <RefundsPage /> },
      { path: '/help', element: <HelpPage /> },
      { path: '/jobs/:id', element: <JobDetailsPage /> },
      { path: '/jobs/:id/edit', element: <NonAdminOnly><EditJobPage /></NonAdminOnly> },
      { path: '/my-gigs', element: <MyGigsRedirect /> },
      { path: '/messages', element: <NonAdminOnly><MessagesPage /></NonAdminOnly> },
      { path: '/notifications', element: <NonAdminOnly><NotificationsPage /></NonAdminOnly> },
      { path: '/messages/:threadId', element: <NonAdminOnly><ChatPage /></NonAdminOnly> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/top-up', element: <RequireAuth title="Log in to top up"><NonAdminOnly><TopUpPage /></NonAdminOnly></RequireAuth> },
      {
        path: '/admin',
        element: (
          <RequireAuth title="Admin access required">
            <AdminOnly>
              <AdminPage />
            </AdminOnly>
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export function App() {
  usePreventZoom()

  return <RouterProvider router={router} />
}