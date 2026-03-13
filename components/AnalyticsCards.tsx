import { TrendingUp, CheckCircle2, MapPin, Clock } from 'lucide-react'
import { AnalyticsData } from '@/lib/mockApi'

interface StatCard {
  title: string
  value: string | number
  icon: React.ReactNode
  trend?: string
  colorClass: string
  borderClass: string
  iconClass: string
}

interface AnalyticsCardsProps {
  analytics: AnalyticsData | null
}

export default function AnalyticsCards({ analytics }: AnalyticsCardsProps) {
  const stats: StatCard[] = [
    {
      title: 'Total Calls',
      value: analytics?.totalCalls ?? 0,
      icon: <Clock size={20} />,
      colorClass: '',
      borderClass: 'border-border hover:border-border/80',
      iconClass: 'text-primary bg-primary/10',
    },
    {
      title: 'Successful Conversations',
      value: analytics?.successfulConversations ?? 0,
      icon: <CheckCircle2 size={20} />,
      colorClass: '',
      borderClass: 'border-border hover:border-border/80',
      iconClass: 'text-primary bg-primary/10',
    },
    {
      title: 'Site Visit Confirmations',
      value: analytics?.siteVisitsScheduled ?? 0,
      icon: <MapPin size={20} />,
      colorClass: '',
      borderClass: 'border-border hover:border-border/80',
      iconClass: 'text-primary bg-primary/10',
    },
    {
      title: 'Pending Followups',
      value: analytics?.pendingFollowups ?? 0,
      icon: <TrendingUp size={20} />,
      colorClass: '',
      borderClass: 'border-border hover:border-border/80',
      iconClass: 'text-primary bg-primary/10',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat, index) => (
        <div
          key={index}
          className={`rounded border ${stat.borderClass} bg-card p-6 transition-all duration-200`}
        >
          <div className="flex items-start justify-between mb-4">
            <div className={`p-2 rounded ${stat.iconClass}`}>
              {stat.icon}
            </div>
            {stat.trend && (
              <span className="text-xs font-semibold text-green-600 bg-green-500/10 px-2 py-1 rounded">
                {stat.trend}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-2">{stat.title}</p>
          <p className="text-3xl font-bold text-foreground">{stat.value}</p>
        </div>
      ))}
    </div>
  )
}
