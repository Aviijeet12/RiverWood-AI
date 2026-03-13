'use client'

import { CalendarDays, Home, MapPinned, ReceiptText, Sparkles } from 'lucide-react'
import { CustomerProfile } from '@/lib/mockApi'

interface CustomerProfilePanelProps {
  profile: CustomerProfile | null
}

export default function CustomerProfilePanel({ profile }: CustomerProfilePanelProps) {
  if (!profile) {
    return (
      <div className="rounded border border-border bg-card p-8">
        <p className="text-sm text-muted-foreground">Loading customer profile...</p>
      </div>
    )
  }

  const property = profile.propertyInformation

  return (
    <div className="rounded border border-border bg-card p-8 space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles size={14} />
            Live Customer Profile
          </div>
          <h2 className="text-2xl font-bold text-foreground">{profile.customerName}</h2>
          <p className="text-sm text-muted-foreground">
            Customer ID {profile.id} | Current stage: {profile.currentStage}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded border border-border bg-muted/30 px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Property ID</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{property.propertyId}</p>
          </div>
          <div className="rounded border border-border bg-muted/30 px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Possession Target</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{property.possessionTarget}</p>
            <p className="mt-2 text-xs text-muted-foreground">{property.completionStatus || 'In Progress'}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded border border-border bg-muted/20 p-5">
          <div className="mb-3 flex items-center gap-2 text-foreground">
            <Home size={18} />
            <h3 className="font-semibold">Property Information</h3>
          </div>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>{property.projectName}</p>
            <p className="flex items-center gap-2">
              <MapPinned size={14} />
              {property.location}
            </p>
            <p>Plot size: {property.plotSize}</p>
            <p>Facing: {property.facing}</p>
            <p className="flex items-center gap-2">
              <ReceiptText size={14} />
              {property.paymentStatus}
            </p>
          </div>
        </div>

        <div className="rounded border border-border bg-muted/20 p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2 text-foreground">
            <CalendarDays size={18} />
            <h3 className="font-semibold">Upcoming Schedules</h3>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {profile.upcomingSchedules.length === 0 ? (
              <div className="rounded border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                No follow-up schedules are recorded yet.
              </div>
            ) : (
              profile.upcomingSchedules.map((schedule) => (
                <div key={schedule.id} className="rounded border border-border bg-card px-4 py-3">
                  <p className="text-sm font-semibold text-foreground">{schedule.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {schedule.date} | {schedule.time}
                  </p>
                  <p className="mt-2 inline-flex rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                    {schedule.status}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded border border-border bg-muted/20 p-5">
        <h3 className="text-lg font-semibold text-foreground">Latest Conversation Summary</h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {profile.lastConversationSummary || 'The next customer request will appear here as soon as the conversation updates.'}
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-foreground">Property Updates</h3>
        <div className="grid gap-3">
          {profile.propertyUpdates.length === 0 ? (
            <div className="rounded border border-dashed border-border bg-muted/10 p-5 text-sm text-muted-foreground">
              No construction milestone has been surfaced to the customer yet. Ask the agent for the latest property update to start the live build timeline.
            </div>
          ) : (
            profile.propertyUpdates.map((update) => (
              <div key={update.id} className="rounded border border-border bg-muted/20 p-5">
                <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{update.title}</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{update.detail}</p>
                  </div>
                  <div className="shrink-0 text-left md:text-right">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{update.date}</p>
                    <p className="mt-2 inline-flex rounded-full border border-border px-2 py-1 text-xs text-foreground">
                      {update.status}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
