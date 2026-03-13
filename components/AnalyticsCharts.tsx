'use client'

import { AnalyticsData } from '@/lib/mockApi'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts'

interface AnalyticsChartsProps {
  data: AnalyticsData
}

export default function AnalyticsCharts({ data }: AnalyticsChartsProps) {
  const chartColors = {
    primary: '#00d9ff',
    secondary: '#b80ff7',
    accent: '#ff006e',
    grid: 'rgba(255, 255, 255, 0.1)',
    text: '#e8e8f0',
  }

  return (
    <div className="space-y-6">
      {/* Calls Per Day Chart */}
      <div className="rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl p-6 hover:border-primary/50 transition-all duration-300 hover:shadow-xl hover:shadow-primary/10">
        <h3 className="text-lg font-semibold text-foreground mb-6">Calls Per Day</h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data.callsPerDay}>
            <defs>
              <linearGradient id="callsGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartColors.primary} stopOpacity={0.8} />
                <stop offset="95%" stopColor={chartColors.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey="day" stroke={chartColors.text} />
            <YAxis stroke={chartColors.text} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(10, 10, 20, 0.8)',
                border: `1px solid ${chartColors.primary}`,
                borderRadius: '8px',
              }}
              labelStyle={{ color: chartColors.text }}
            />
            <Area
              type="monotone"
              dataKey="calls"
              stroke={chartColors.primary}
              fillOpacity={1}
              fill="url(#callsGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Success Rate Chart */}
      <div className="rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl p-6 hover:border-secondary/50 transition-all duration-300 hover:shadow-xl hover:shadow-secondary/10">
        <h3 className="text-lg font-semibold text-foreground mb-6">Conversation Success Rate by Stage</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data.successRate}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey="stage" stroke={chartColors.text} />
            <YAxis stroke={chartColors.text} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(10, 10, 20, 0.8)',
                border: `1px solid ${chartColors.secondary}`,
                borderRadius: '8px',
              }}
              labelStyle={{ color: chartColors.text }}
            />
            <Bar dataKey="rate" fill={chartColors.secondary} radius={[8, 8, 0, 0]}>
              {data.successRate.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={index % 2 === 0 ? chartColors.secondary : chartColors.primary}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Activity Timeline Chart */}
      <div className="rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl p-6 hover:border-accent/50 transition-all duration-300 hover:shadow-xl hover:shadow-accent/10">
        <h3 className="text-lg font-semibold text-foreground mb-6">Agent Activity Timeline</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data.activityTimeline}>
            <defs>
              <linearGradient id="activityGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartColors.accent} stopOpacity={0.8} />
                <stop offset="95%" stopColor={chartColors.accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey="time" stroke={chartColors.text} />
            <YAxis stroke={chartColors.text} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(10, 10, 20, 0.8)',
                border: `1px solid ${chartColors.accent}`,
                borderRadius: '8px',
              }}
              labelStyle={{ color: chartColors.text }}
            />
            <Line
              type="monotone"
              dataKey="calls"
              stroke={chartColors.accent}
              strokeWidth={3}
              dot={{ fill: chartColors.accent, r: 5 }}
              activeDot={{ r: 7 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Conversion Funnel */}
      <div className="rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl p-6 hover:border-primary/50 transition-all duration-300 hover:shadow-xl hover:shadow-primary/10">
        <h3 className="text-lg font-semibold text-foreground mb-6">Site Visit Conversion Funnel</h3>
        <div className="space-y-4">
          {[
            { label: 'Total Conversations', value: 143, percent: 100, color: 'from-primary to-cyan-400' },
            { label: 'Site Visits Scheduled', value: 87, percent: 61, color: 'from-secondary to-purple-500' },
            { label: 'Site Visits Completed', value: 72, percent: 50, color: 'from-accent to-red-500' },
            { label: 'Conversions to Sales', value: 56, percent: 39, color: 'from-emerald-500 to-green-500' },
          ].map((stage, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">{stage.label}</p>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-primary">{stage.value}</span>
                  <span className="text-xs text-muted-foreground">{stage.percent}%</span>
                </div>
              </div>
              <div className="h-3 rounded-full bg-muted/30 border border-border/50 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${stage.color} transition-all duration-500`}
                  style={{ width: `${stage.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
