import { useState } from 'react'
import { PageHeader } from '@/components/layout/app-shell'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab'
import { AdminCatalogPartnersTab } from '@/components/admin/AdminCatalogPartnersTab'
import { AdminApplicationsTab } from '@/components/admin/AdminApplicationsTab'
import { AdminDisputesTab } from '@/components/admin/AdminDisputesTab'
import { AdminReportsTab } from '@/components/admin/AdminReportsTab'
import { AdminGigsTab, type AdminGigsFilterState } from '@/components/admin/AdminGigsTab'
import { AdminUsersTab, type AdminUsersFilterState } from '@/components/admin/AdminUsersTab'
import { AdminTopUpsTab } from '@/components/admin/AdminTopUpsTab'
import { AdminPartnerRidersTab } from '@/components/admin/AdminPartnerRidersTab'
import type { AdminGigsShortcut, AdminUsersShortcut, ApplicationStatus, ReportStatus } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { AdminSettingsTab } from '@/components/admin/AdminSettingsTab'
import { AdminTricycleTab } from '@/components/admin/AdminTricycleTab'
import { AdminStaysTab } from '@/components/admin/AdminStaysTab'

const ADMIN_TAB_TRIGGER =
  'h-full shrink-0 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold text-muted-foreground transition-colors sm:text-xs data-active:bg-card data-active:text-foreground data-active:shadow-card dark:data-active:bg-card dark:data-active:text-foreground'

export function AdminPage() {
  const [activeTab, setActiveTab] = useState('overview')
  const [usersFilters, setUsersFilters] = useState<AdminUsersFilterState>({
    role: 'ALL',
    status: 'ALL',
    activity: 'ALL',
    gigCoinFilter: 'ALL',
  })
  const [gigsFilters, setGigsFilters] = useState<AdminGigsFilterState>({
    q: '',
    status: 'ALL',
    barangay: '',
    city: '',
    schedule: 'ALL',
  })
  const [applicationsStatus, setApplicationsStatus] = useState<'ALL' | ApplicationStatus>('ALL')
  const [disputesStatus, setDisputesStatus] = useState<'ALL' | ReportStatus>('ALL')
  useDocumentTitle('Admin')

  function showUsers(shortcut: AdminUsersShortcut) {
    setUsersFilters({
      role: 'ALL',
      status: shortcut === 'ACTIVE' ? 'ACTIVE' : shortcut === 'SUSPENDED' ? 'SUSPENDED' : 'ALL',
      activity: shortcut === 'CLIENTS' ? 'CLIENTS' : shortcut === 'GIGSTERS' ? 'GIGSTERS' : 'ALL',
      gigCoinFilter: shortcut === 'GIGCOINS' ? 'POSITIVE' : 'ALL',
    })
    setActiveTab('users')
  }

  function showGigs(shortcut: AdminGigsShortcut) {
    setGigsFilters({
      q: '',
      status: shortcut === 'TOTAL' || shortcut === 'URGENT_TODAY' ? 'ALL' : shortcut,
      barangay: '',
      city: '',
      schedule: shortcut === 'URGENT_TODAY' ? 'URGENT_TODAY' : 'ALL',
    })
    setActiveTab('gigs')
  }

  function showApplications(status: ApplicationStatus) {
    setApplicationsStatus(status)
    setActiveTab('applications')
  }

  function showDisputes(status: ReportStatus) {
    setDisputesStatus(status)
    setActiveTab('disputes')
  }

  return (
    <>
      <PageHeader
        title="Admin"
        action={
          <span className="text-xs text-muted-foreground hidden sm:inline">Manage users, gigs, partners & disputes</span>
        }
      />
      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-0">
        <div className="border-b border-border/70 pb-2">
          <div className="no-scrollbar overflow-x-auto px-4 pt-2">
            <TabsList className="flex h-9 w-max min-w-full justify-start gap-0.5 rounded-full bg-muted/80 p-1">
              <TabsTrigger value="overview" className={ADMIN_TAB_TRIGGER}>
                Overview
              </TabsTrigger>
              <TabsTrigger value="disputes" className={ADMIN_TAB_TRIGGER}>
                Disputes
              </TabsTrigger>
              <TabsTrigger value="reports" className={ADMIN_TAB_TRIGGER}>
                Reports
              </TabsTrigger>
              <TabsTrigger value="gigs" className={ADMIN_TAB_TRIGGER}>
                Gigs
              </TabsTrigger>
              <TabsTrigger value="applications" className={ADMIN_TAB_TRIGGER}>
                Applications
              </TabsTrigger>
              <TabsTrigger value="users" className={ADMIN_TAB_TRIGGER}>
                Users
              </TabsTrigger>
              <TabsTrigger value="topups" className={ADMIN_TAB_TRIGGER}>
                Top-Ups
              </TabsTrigger>
              <TabsTrigger value="riders" className={ADMIN_TAB_TRIGGER}>
                Riders
              </TabsTrigger>
              <TabsTrigger value="merchants" className={ADMIN_TAB_TRIGGER}>
                Merchants
              </TabsTrigger>
              <TabsTrigger value="services" className={ADMIN_TAB_TRIGGER}>
                Services
              </TabsTrigger>
              <TabsTrigger value="properties" className={ADMIN_TAB_TRIGGER}>
                Properties
              </TabsTrigger>
              <TabsTrigger value="stays" className={ADMIN_TAB_TRIGGER}>
                Stays
              </TabsTrigger>
              <TabsTrigger value="tricycle" className={ADMIN_TAB_TRIGGER}>
                Tricycle
              </TabsTrigger>
              <TabsTrigger value="settings" className={ADMIN_TAB_TRIGGER}>
                Settings
              </TabsTrigger>
            </TabsList>
          </div>
        </div>
        <TabsContent value="overview">
          <AdminOverviewTab
            onSelectUsersFilter={showUsers}
            onSelectGigsFilter={showGigs}
            onSelectApplicationStatus={showApplications}
            onSelectReportStatus={showDisputes}
            onSelectTricycle={() => setActiveTab('tricycle')}
          />
        </TabsContent>
        <TabsContent value="disputes">
          <AdminDisputesTab status={disputesStatus} onStatusChange={setDisputesStatus} />
        </TabsContent>
        <TabsContent value="reports">
          <AdminReportsTab />
        </TabsContent>
        <TabsContent value="gigs">
          <AdminGigsTab filters={gigsFilters} onFiltersChange={setGigsFilters} />
        </TabsContent>
        <TabsContent value="applications">
          <AdminApplicationsTab status={applicationsStatus} onStatusChange={setApplicationsStatus} />
        </TabsContent>
        <TabsContent value="users">
          <AdminUsersTab filters={usersFilters} onFiltersChange={setUsersFilters} />
        </TabsContent>
        <TabsContent value="topups">
          <AdminTopUpsTab />
        </TabsContent>
        <TabsContent value="riders">
          <AdminPartnerRidersTab />
        </TabsContent>
        <TabsContent value="merchants">
          <AdminCatalogPartnersTab kind="merchants" />
        </TabsContent>
        <TabsContent value="services">
          <AdminCatalogPartnersTab kind="service-providers" />
        </TabsContent>
        <TabsContent value="properties">
          <AdminCatalogPartnersTab kind="properties" />
        </TabsContent>
        <TabsContent value="stays">
          <AdminStaysTab />
        </TabsContent>
        <TabsContent value="tricycle">
          <AdminTricycleTab />
        </TabsContent>
        <TabsContent value="settings">
          <AdminSettingsTab />
        </TabsContent>
      </Tabs>
    </>
  )
}