'use client'

import { AnalyticsData } from '@/lib/mockApi'
import { TrendingUp, CheckCircle2, MapPin, Clock, Star } from 'lucide-react'

interface AnalyticsMetricsProps {
  data: AnalyticsData
}

interface MetricCard {
  title: string
  value: string | number
  icon: React.ReactNode
  colorClass: string
  borderClass: string
  iconClass: string
}

export default function AnalyticsMetrics({ data }: AnalyticsMetricsProps) {
  const metrics: MetricCard[] = [
    {
      title: 'Total Calls',
      value: data.totalCalls,
      icon: <TrendingUp size={20} />,
      colorClass: 'from-primary/10 to-primary/5',
      borderClass: 'border-primary/30 hover:border-primary/60',
      iconClass: 'text-primary bg-primary/20',
    },
    {
      title: 'Successful Conversations',
      value: data.successfulConversations,
      icon: <CheckCircle2 size={20} />,
      colorClass: 'from-secondary/10 to-secondary/5',
      borderClass: 'border-secondary/30 hover:border-secondary/60',
      iconClass: 'text-secondary bg-secondary/20',
    },
    {
      title: 'Site Visits Scheduled',
      value: data.siteVisitsScheduled,
      icon: <MapPin size={20} />,
      colorClass: 'from-accent/10 to-accent/5',
      borderClass: 'border-accent/30 hover:border-accent/60',
      iconClass: 'text-accent bg-accent/20',
    },
    {
      title: 'Avg Call Duration',
      value: data.avgCallDuration,
      icon: <Clock size={20} />,
      colorClass: 'from-primary/10 to-cyan-500/5',
      borderClass: 'border-primary/30 hover:border-primary/60',
      iconClass: 'text-primary bg-primary/20',
    },
    {
      title: 'Customer Satisfaction',
      value: `${data.satisfactionScore}/5.0`,
      icon: <Star size={20} />,
      colorClass: 'from-secondary/10 to-secondary/5',
      borderClass: 'border-secondary/30 hover:border-secondary/60',
      iconClass: 'text-secondary bg-secondary/20',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      {metrics.map((metric, index) => (
        <div
          key={index}
          className={`rounded-xl border ${metric.borderClass} bg-gradient-to-br ${metric.colorClass} backdrop-blur-lg p-6 transition-all duration-300 cursor-pointer hover:shadow-lg`}
        >
          <div className="flex items-start justify-between mb-4">
            <div className={`p-3 rounded-lg ${metric.iconClass}`}>
              {metric.icon}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-2">{metric.title}</p>
          <p className="text-3xl font-bold text-foreground">{metric.value}</p>
        </div>
      ))}
    </div>
  )
}
