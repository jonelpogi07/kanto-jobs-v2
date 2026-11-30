import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from '@/components/layout/app-shell'
import { AdminOnly, NonAdminOnly, RedirectIfAuthed, RequireAuth } from '@/components/require-auth'
import { AdminPage } from '@/pages/admin-page'
import { ChatPage } from '@/pages/chat-page'
import { ExplorePage } from '@/pages/explore-page'
import { JobDetailsPage } from '@/pages/job-details-page'
import { LoginPage } from '@/pages/login-page'
import { MessagesPage } from '@/pages/messages-page'
import { MyGigsPage } from '@/pages/my-gigs-page'
import { PostJobPage } from '@/pages/post-job-page'
import { EditJobPage } from '@/pages/edit-job-page'
import { ProfilePage } from '@/pages/profile-page'
import { NotFound } from '@/pages/not-found-page'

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
      {
        path: '/explore',
        element: (
          <NonAdminOnly>
            <ExplorePage />
          </NonAdminOnly>
        ),
      },
      { path: '/jobs/:id', element: <JobDetailsPage /> },
      { path: '/jobs/:id/edit', element: <EditJobPage /> },
      {
        path: '/post-job',
        element: (
          <NonAdminOnly>
            <PostJobPage />
          </NonAdminOnly>
        ),
      },
      {
        path: '/post-gig',
        element: (
          <NonAdminOnly>
            <PostJobPage />
          </NonAdminOnly>
        ),
      },
      {
        path: '/my-gigs',
        element: (
          <NonAdminOnly>
            <MyGigsPage />
          </NonAdminOnly>
        ),
      },
      { path: '/messages', element: <MessagesPage /> },
      { path: '/messages/:threadId', element: <ChatPage /> },
      { path: '/profile', element: <ProfilePage /> },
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
  return <RouterProvider router={router} />
}
