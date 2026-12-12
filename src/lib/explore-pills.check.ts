// Self-check for explore-pills.ts. Run: node src/lib/explore-pills.check.ts
import assert from 'node:assert/strict'
import type { ApplicationDTO, JobPostDTO } from '@/types'
import {
  countOffersAwaitingMe,
  hasPills,
  isGigsterBookingIMade,
  isGigsterBookingOfMe,
  isPlainApplication,
  isPlainPostedGig,
  isServiceBookingIMade,
  isServiceBookingOfMe,
  myGigsRedirectPath,
  parsePill,
} from './explore-pills.ts'

const job = (j: Partial<JobPostDTO>) => j as JobPostDTO
const app = (a: Partial<ApplicationDTO>) => a as ApplicationDTO

assert.equal(hasPills('orders'), false)
assert.equal(hasPills('merchant'), true)
assert.equal(parsePill('mine'), 'mine')
assert.equal(parsePill('incoming'), 'incoming')
assert.equal(parsePill('bogus'), 'all')
assert.equal(parsePill(null), 'all')

const redirect = (q: string) => myGigsRedirectPath(new URLSearchParams(q))
assert.equal(redirect('tab=posted&gig=42'), '/explore?tab=gigs&pill=mine&gig=42')
assert.equal(redirect(''), '/explore?tab=gigs&pill=mine')
assert.equal(redirect('tab=weird'), '/explore?tab=gigs&pill=mine')
assert.equal(redirect('tab=applied'), '/explore?tab=gigs&pill=incoming')
assert.equal(redirect('tab=direct'), '/explore?tab=services&pill=incoming')
assert.equal(redirect('tab=stays'), '/explore?tab=properties&pill=mine')

assert.equal(isPlainPostedGig(job({ tricycleMode: 'PASAKAY', targetProviderId: 7 })), false)
assert.equal(isServiceBookingIMade(job({ tricycleMode: 'PASAKAY', targetProviderId: 7 })), false)
assert.equal(isPlainPostedGig(job({ targetGigsterId: 40 })), false)
assert.equal(isGigsterBookingIMade(job({ targetGigsterId: 40 })), true)
assert.equal(isServiceBookingIMade(job({ targetProviderId: 7 })), true)
assert.equal(isPlainPostedGig(job({})), true)

const booked = app({ status: 'INVITED', job: job({ targetGigsterId: 5 }) })
assert.equal(isGigsterBookingOfMe(booked, 5), true)
assert.equal(isPlainApplication(booked, 5, null), false)
const publicInvite = app({ status: 'INVITED', job: job({}) })
assert.equal(isPlainApplication(app({ status: 'PENDING', job: job({ tricycleMode: 'PASAKAY' }) }), 5, null), false)
assert.equal(isGigsterBookingOfMe(publicInvite, 5), false)
assert.equal(isPlainApplication(publicInvite, 5, null), true)
const serviceReq = app({ job: job({ sourceType: 'SERVICE', visibility: 'DIRECT', targetProviderId: 9 }) })
assert.equal(isServiceBookingOfMe(serviceReq, 9), true)
assert.equal(isServiceBookingOfMe(serviceReq, null), false)
assert.equal(isPlainApplication(serviceReq, 5, 9), false)

assert.equal(countOffersAwaitingMe([
  app({ offerStatus: 'PENDING_APPLICANT', job: job({ status: 'OPEN' }) }),
  app({ offerStatus: 'PENDING_APPLICANT', job: job({ status: 'CANCELLED' }) }),
  app({ offerStatus: null, job: job({ status: 'OPEN' }) }),
]), 1)

console.log('explore-pills ok')
