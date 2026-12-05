import { useState } from 'react'
import { PageHeader } from '@/components/layout/app-shell'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab'
import { AdminCatalogPartnersTab } from '@/components/admin/AdminCatalogPartnersTab'
import { AdminApplicationsTab } from '@/components/admin/AdminApplicationsTab'
import { AdminDisputesTab } from '@/components/admin/AdminDisputesTab'
import { AdminGigsTab, type AdminGigsFilterState } from '@/components/admin/AdminGigsTab'
import { AdminUsersTab, type AdminUsersFilterState } from '@/components/admin/AdminUsersTab'
import { AdminTopUpsTab } from '@/components/admin/AdminTopUpsTab'
import type { AdminGigsShortcut, AdminUsersShortcut, ApplicationStatus, ReportStatus } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { AdminSettingsTab } from '@/components/admin/AdminSettingsTab'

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
        <div className="overflow-x-auto no-scrollbar px-4 pt-1.5">
          <TabsList className="flex h-10 w-max min-w-full justify-start gap-1">
            <TabsTrigger value="overview" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Overview
            </TabsTrigger>
            <TabsTrigger value="disputes" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Disputes
            </TabsTrigger>
            <TabsTrigger value="gigs" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Gigs
            </TabsTrigger>
            <TabsTrigger value="applications" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Applications
            </TabsTrigger>
            <TabsTrigger value="users" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Users
            </TabsTrigger>
            <TabsTrigger value="topups" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Top-Ups
            </TabsTrigger>
            <TabsTrigger value="merchants" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Merchants
            </TabsTrigger>
            <TabsTrigger value="services" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Services
            </TabsTrigger>
            <TabsTrigger value="settings" className="h-full shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold sm:text-xs">
              Settings
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview">
          <AdminOverviewTab
            onSelectUsersFilter={showUsers}
            onSelectGigsFilter={showGigs}
            onSelectApplicationStatus={showApplications}
            onSelectReportStatus={showDisputes}
          />
        </TabsContent>
        <TabsContent value="disputes">
          <AdminDisputesTab status={disputesStatus} onStatusChange={setDisputesStatus} />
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
        <TabsContent value="merchants">
          <AdminCatalogPartnersTab kind="merchants" />
        </TabsContent>
        <TabsContent value="services">
          <AdminCatalogPartnersTab kind="service-providers" />
        </TabsContent>
        <TabsContent value="settings">
          <AdminSettingsTab />
        </TabsContent>
      </Tabs>
    </>
  )
}