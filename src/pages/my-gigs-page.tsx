import { useSearchParams } from 'react-router'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/layout/app-shell'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { RequireAuth } from '@/components/require-auth'
import { useRefreshAll, useMyServiceProvider } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { StaysTab } from '@/components/property/stays-tab'
import { PostedGigs } from '@/components/explore/mine/posted-gigs'
import { AppliedGigs } from '@/components/explore/mine/applied-gigs'
import { DirectRequests } from '@/components/explore/mine/direct-requests'

export function MyGigsPage() {
  const { user } = useAuth()
  const { data: serviceProvider } = useMyServiceProvider()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab = requestedTab === 'applied' ? 'applied'
    : requestedTab === 'direct' && serviceProvider ? 'direct'
    : requestedTab === 'stays' ? 'stays'
    : 'posted'
  const refreshAll = useRefreshAll()
  useDocumentTitle('My Gigs')
  return (
    <PullToRefresh onRefresh={refreshAll} className="flex flex-col">
      <PageHeader
        title="My Gigs"
        action={
          user ? <GigCoinBadge /> : null
        }
      />
      <RequireAuth title="Log in to see your gigs">
        <Tabs
          value={tab}
          onValueChange={(v) => setSearchParams({ tab: v }, { replace: true })}
          className="gap-0"
        >
          <div className="px-4 pt-3">
            <TabsList className={`grid h-11 w-full ${serviceProvider ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <TabsTrigger value="posted" className="text-sm font-semibold">
                Posted by Me
              </TabsTrigger>
              <TabsTrigger value="applied" className="text-sm font-semibold">
                Applied by Me
              </TabsTrigger>
              {serviceProvider ? (
                <TabsTrigger value="direct" className="text-sm font-semibold">
                  Direct Requests
                </TabsTrigger>
              ) : null}
              <TabsTrigger value="stays" className="text-sm font-semibold">
                Stays
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="posted">
            <PostedGigs include={() => true} showOrders emptyTitle="No gigs posted yet" emptyBody="Need help with an errand or repair?" />
          </TabsContent>
          <TabsContent value="applied">
            <AppliedGigs
              include={(application) => application.job?.visibility !== 'DIRECT' || application.job?.sourceType !== 'SERVICE'}
              emptyTitle="No pitches sent yet"
              emptyBody="Find a gig nearby and send your first pitch."
            />
          </TabsContent>
          <TabsContent value="stays">
            <StaysTab side="guest" />
            <StaysTab side="owner" />
          </TabsContent>
          {serviceProvider ? (
            <TabsContent value="direct">
              <DirectRequests providerId={serviceProvider.id} />
            </TabsContent>
          ) : null}
        </Tabs>
      </RequireAuth>
    </PullToRefresh>
  )
}
