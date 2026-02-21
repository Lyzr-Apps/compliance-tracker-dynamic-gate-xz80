'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { FiShield, FiAlertTriangle, FiUsers, FiFileText, FiSettings, FiPlus, FiDownload, FiClock, FiPause, FiPlay, FiCheckCircle, FiXCircle, FiTrendingUp, FiTrendingDown, FiRefreshCw, FiChevronRight, FiActivity, FiHash, FiMail, FiMessageSquare, FiTrash2, FiX, FiArrowUp, FiCalendar, FiLoader } from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const COMPLIANCE_AGENT_ID = '6999eb97d3d55ea1a1fd6ff1'
const PERFORMANCE_AGENT_ID = '6999eb7bd8b0b100ee81f6c3'
const SCHEDULE_ID = '6999eb9e399dfadeac37fb70'

const CATEGORIES = [
  'Inventory Accuracy',
  'Packing & Labeling',
  'Shipping Documentation',
  'Time-based Compliance',
  'Safety & Quality',
] as const

const SEVERITY_COLORS: Record<string, string> = {
  LOW: '#20D475',
  MEDIUM: '#4DA6CC',
  HIGH: '#F59E0B',
  CRITICAL: '#811D1D',
}

// ─── Theme ───────────────────────────────────────────────────────────────────

const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '160 30% 4%',
  '--foreground': '160 20% 95%',
  '--card': '160 30% 6%',
  '--card-foreground': '160 20% 95%',
  '--primary': '160 20% 95%',
  '--primary-foreground': '160 30% 10%',
  '--secondary': '160 25% 12%',
  '--secondary-foreground': '160 20% 95%',
  '--accent': '160 70% 40%',
  '--accent-foreground': '160 20% 98%',
  '--destructive': '0 63% 31%',
  '--destructive-foreground': '160 20% 95%',
  '--muted': '160 22% 15%',
  '--muted-foreground': '160 15% 60%',
  '--border': '160 22% 15%',
  '--input': '160 22% 20%',
  '--ring': '160 70% 40%',
  '--radius': '0.75rem',
  '--chart-1': '160 75% 50%',
  '--chart-2': '142 65% 45%',
  '--chart-3': '180 55% 50%',
  '--chart-4': '120 50% 50%',
  '--chart-5': '200 50% 55%',
  '--sidebar-background': '160 30% 5%',
  '--sidebar-foreground': '160 20% 95%',
  '--sidebar-border': '160 22% 12%',
  '--sidebar-primary': '160 70% 40%',
  '--sidebar-accent': '160 22% 12%',
  '--popover': '160 30% 6%',
  '--popover-foreground': '160 20% 95%',
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface ErrorLog {
  id: string
  team_member: string
  category: string
  severity: string
  description: string
  date: string
  is_repeat: boolean
  escalation_required: boolean
  escalation_reason: string
  notification_status: { slack_sent: boolean; email_sent: boolean }
  accountability_message: string
  corrective_action: string
  acknowledgment_deadline: string
  logged_at: string
}

interface TeamMember {
  id: string
  name: string
  email: string
  slackHandle: string
  role: string
}

interface ReportData {
  report_title?: string
  report_period?: string
  generated_date?: string
  executive_summary?: string
  total_errors?: number
  total_team_members_affected?: number
  individual_breakdowns?: Array<{
    team_member?: string
    total_errors?: number
    category_breakdown?: Record<string, number>
    repeat_error_count?: number
    severity_distribution?: Record<string, number>
    trend?: string
    evidence_summary?: string
    recommendation?: string
  }>
  category_analysis?: Array<{
    category?: string
    total_errors?: number
    most_affected_member?: string
    trend?: string
    key_finding?: string
  }>
  recommendations?: string[]
  role_transition_flags?: Array<{
    team_member?: string
    reason?: string
    supporting_evidence?: string
  }>
}

// ─── Defaults ────────────────────────────────────────────────────────────────

const DEFAULT_TEAM: TeamMember[] = [
  { id: '1', name: 'Marcus Chen', email: 'marcus.chen@shipguard.com', slackHandle: '@marcus.chen', role: 'Warehouse Lead' },
  { id: '2', name: 'Sarah Kim', email: 'sarah.kim@shipguard.com', slackHandle: '@sarah.kim', role: 'Shipping Clerk' },
  { id: '3', name: 'David Rodriguez', email: 'david.rod@shipguard.com', slackHandle: '@david.rod', role: 'Inventory Specialist' },
  { id: '4', name: 'Emily Patel', email: 'emily.patel@shipguard.com', slackHandle: '@emily.patel', role: 'Quality Inspector' },
  { id: '5', name: 'James Wilson', email: 'james.wilson@shipguard.com', slackHandle: '@james.wilson', role: 'Packing Supervisor' },
  { id: '6', name: 'Lisa Chang', email: 'lisa.chang@shipguard.com', slackHandle: '@lisa.chang', role: 'Dock Manager' },
]

const SAMPLE_ERRORS: ErrorLog[] = [
  {
    id: 'ERR-001', team_member: 'Marcus Chen', category: 'Inventory Accuracy', severity: 'HIGH',
    description: 'Miscounted SKU #4521 during cycle count. Physical count showed 45 units, system recorded 52. Variance of 7 units.',
    date: '2025-02-17', is_repeat: false, escalation_required: false, escalation_reason: '',
    notification_status: { slack_sent: true, email_sent: true },
    accountability_message: 'Marcus, an inventory variance of 7 units was recorded for SKU #4521. Please verify the count and submit a corrective report by EOD.',
    corrective_action: 'Re-count SKU #4521, investigate root cause of variance, update system records.',
    acknowledgment_deadline: '2025-02-18T17:00:00Z', logged_at: '2025-02-17T09:30:00Z',
  },
  {
    id: 'ERR-002', team_member: 'Sarah Kim', category: 'Packing & Labeling', severity: 'MEDIUM',
    description: 'Incorrect shipping label applied to order #ORD-8932. Customer address was outdated. Caught at QC checkpoint.',
    date: '2025-02-18', is_repeat: false, escalation_required: false, escalation_reason: '',
    notification_status: { slack_sent: true, email_sent: true },
    accountability_message: 'Sarah, a labeling error was found on order #ORD-8932. Please review the address verification procedure before packing.',
    corrective_action: 'Review address verification SOP, re-label package with correct address.',
    acknowledgment_deadline: '2025-02-19T17:00:00Z', logged_at: '2025-02-18T14:15:00Z',
  },
  {
    id: 'ERR-003', team_member: 'David Rodriguez', category: 'Shipping Documentation', severity: 'CRITICAL',
    description: 'Missing customs declaration on international shipment to Brazil. Order #INT-4401 held at port.',
    date: '2025-02-19', is_repeat: true, escalation_required: true, escalation_reason: 'Repeat offense on customs documentation. 3rd occurrence in 30 days.',
    notification_status: { slack_sent: true, email_sent: true },
    accountability_message: 'David, this is the 3rd documentation error this month. This shipment is now held at port. Immediate supervisor meeting required.',
    corrective_action: 'Complete customs documentation refresher training, pair with senior associate for next 10 international shipments.',
    acknowledgment_deadline: '2025-02-19T12:00:00Z', logged_at: '2025-02-19T08:45:00Z',
  },
  {
    id: 'ERR-004', team_member: 'Emily Patel', category: 'Safety & Quality', severity: 'LOW',
    description: 'Failed to wear required PPE (safety goggles) in Zone C for approximately 5 minutes during pallet wrapping.',
    date: '2025-02-20', is_repeat: false, escalation_required: false, escalation_reason: '',
    notification_status: { slack_sent: true, email_sent: false },
    accountability_message: 'Emily, PPE is mandatory in Zone C at all times. Please review safety protocols.',
    corrective_action: 'Review Zone C safety protocols, sign PPE compliance acknowledgment.',
    acknowledgment_deadline: '2025-02-21T17:00:00Z', logged_at: '2025-02-20T11:20:00Z',
  },
  {
    id: 'ERR-005', team_member: 'Marcus Chen', category: 'Time-based Compliance', severity: 'MEDIUM',
    description: 'Late submission of end-of-shift inventory reconciliation report. Report due at 18:00, submitted at 19:45.',
    date: '2025-02-20', is_repeat: true, escalation_required: false, escalation_reason: '',
    notification_status: { slack_sent: true, email_sent: true },
    accountability_message: 'Marcus, your shift report was submitted 1 hour 45 minutes late. This is a repeat occurrence. Timely submissions are essential for operations.',
    corrective_action: 'Set reminder alarm for shift report submission, review time management practices.',
    acknowledgment_deadline: '2025-02-21T17:00:00Z', logged_at: '2025-02-20T20:00:00Z',
  },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function generateId() {
  return 'ERR-' + Math.random().toString(36).substring(2, 8).toUpperCase()
}

function severityBadge(severity: string) {
  const color = SEVERITY_COLORS[severity?.toUpperCase()] || '#889E93'
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: color + '20', color: color, border: `1px solid ${color}40` }}
    >
      {severity?.toUpperCase() || 'N/A'}
    </span>
  )
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Sidebar Nav ─────────────────────────────────────────────────────────────

function SidebarNav({ activeScreen, onNavigate }: { activeScreen: string; onNavigate: (s: string) => void }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: FiShield },
    { id: 'log-error', label: 'Log Error', icon: FiPlus },
    { id: 'team', label: 'Team Members', icon: FiUsers },
    { id: 'reports', label: 'Reports', icon: FiFileText },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <div className="w-64 h-screen flex flex-col border-r border-border shrink-0" style={{ backgroundColor: 'hsl(160, 30%, 5%)' }}>
      <div className="p-6 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#1FAD6E' }}>
          <FiShield className="w-5 h-5" style={{ color: '#070F0C' }} />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>ShipGuard</h1>
          <p className="text-xs text-muted-foreground">Compliance Monitor</p>
        </div>
      </div>
      <Separator />
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = activeScreen === item.id
          const IconComp = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive ? 'text-accent-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              style={isActive ? { backgroundColor: '#1FAD6E20', color: '#1FAD6E' } : {}}
            >
              <IconComp className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}
      </nav>
      <div className="p-4">
        <Card className="border-border" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
          <CardContent className="p-3">
            <p className="text-xs font-medium text-muted-foreground mb-2">Powered by AI Agents</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#20D475' }} />
                <span className="text-xs text-foreground">Compliance Monitor</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#20D475' }} />
                <span className="text-xs text-foreground">Performance Report</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─── Dashboard Screen ────────────────────────────────────────────────────────

function DashboardScreen({
  errors,
  onNavigate,
  activeAgentId,
}: {
  errors: ErrorLog[]
  onNavigate: (s: string) => void
  activeAgentId: string | null
}) {
  const totalErrors = errors.length
  const escalationCount = errors.filter((e) => e.escalation_required).length
  const repeatCount = errors.filter((e) => e.is_repeat).length

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    errors.forEach((e) => {
      counts[e.category] = (counts[e.category] || 0) + 1
    })
    return counts
  }, [errors])

  const topCategory = useMemo(() => {
    const entries = Object.entries(categoryCounts)
    if (entries.length === 0) return 'N/A'
    entries.sort((a, b) => b[1] - a[1])
    return entries[0][0]
  }, [categoryCounts])

  const memberCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    errors.forEach((e) => {
      counts[e.team_member] = (counts[e.team_member] || 0) + 1
    })
    return counts
  }, [errors])

  const topRepeatOffender = useMemo(() => {
    const repeatErrors = errors.filter((e) => e.is_repeat)
    const counts: Record<string, number> = {}
    repeatErrors.forEach((e) => {
      counts[e.team_member] = (counts[e.team_member] || 0) + 1
    })
    const entries = Object.entries(counts)
    if (entries.length === 0) return 'None'
    entries.sort((a, b) => b[1] - a[1])
    return entries[0][0]
  }, [errors])

  const severityCounts = useMemo(() => {
    const counts: Record<string, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 }
    errors.forEach((e) => {
      const sev = e.severity?.toUpperCase() || 'LOW'
      counts[sev] = (counts[sev] || 0) + 1
    })
    return counts
  }, [errors])

  const statCards = [
    { label: 'Total Errors', value: totalErrors, icon: FiAlertTriangle, color: '#4DA6CC' },
    { label: 'Top Category', value: topCategory, icon: FiHash, color: '#20D475', small: true },
    { label: 'Repeat Offenders', value: topRepeatOffender, icon: FiRefreshCw, color: '#F59E0B', small: true },
    { label: 'Escalations', value: escalationCount, icon: FiArrowUp, color: '#811D1D' },
    { label: 'Repeat Errors', value: repeatCount, icon: FiTrendingUp, color: '#3AB5B5' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Compliance overview and recent activity</p>
        </div>
        <Button onClick={() => onNavigate('log-error')} style={{ backgroundColor: '#1FAD6E', color: '#070F0C' }} className="font-semibold">
          <FiPlus className="w-4 h-4 mr-2" /> Log New Error
        </Button>
      </div>

      {activeAgentId && (
        <Alert className="border-border" style={{ backgroundColor: '#1FAD6E15', borderColor: '#1FAD6E40' }}>
          <FiActivity className="h-4 w-4" style={{ color: '#1FAD6E' }} />
          <AlertTitle style={{ color: '#1FAD6E' }}>Agent Processing</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            {activeAgentId === COMPLIANCE_AGENT_ID ? 'Compliance Monitor Agent' : 'Performance Report Agent'} is currently processing...
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((stat) => {
          const IconComp = stat.icon
          return (
            <Card key={stat.label} className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: stat.color + '20' }}>
                    <IconComp className="w-4 h-4" style={{ color: stat.color }} />
                  </div>
                </div>
                <p className={`font-bold text-foreground ${stat.small ? 'text-sm' : 'text-2xl'}`}>{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Recent Errors</CardTitle>
            <CardDescription>Latest procedural errors logged this period</CardDescription>
          </CardHeader>
          <CardContent>
            {errors.length === 0 ? (
              <div className="text-center py-8">
                <FiCheckCircle className="w-10 h-10 mx-auto mb-3" style={{ color: '#1FAD6E' }} />
                <p className="text-sm text-muted-foreground">No errors logged this week. Great compliance!</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => onNavigate('log-error')}>
                  <FiPlus className="w-3 h-3 mr-1" /> Log First Error
                </Button>
              </div>
            ) : (
              <ScrollArea className="h-[320px]">
                <div className="space-y-0">
                  {errors.slice().reverse().map((err) => (
                    <div key={err.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ backgroundColor: '#1E3028', color: '#EFF3F1' }}>
                          {err.team_member?.split(' ').map(n => n[0]).join('') || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{err.team_member}</p>
                          <p className="text-xs text-muted-foreground truncate">{err.category} - {err.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {err.is_repeat && <Badge variant="outline" className="text-xs border-yellow-500/40 text-yellow-500">Repeat</Badge>}
                        {severityBadge(err.severity)}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">Severity Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(severityCounts).map(([sev, count]) => (
                  <div key={sev} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: SEVERITY_COLORS[sev] || '#889E93' }} />
                      <span className="text-sm text-foreground">{sev}</span>
                    </div>
                    <span className="text-sm font-semibold text-foreground">{count}</span>
                  </div>
                ))}
              </div>
              {totalErrors > 0 && (
                <div className="mt-4">
                  <div className="flex h-2 rounded-full overflow-hidden" style={{ backgroundColor: '#1E3028' }}>
                    {Object.entries(severityCounts).map(([sev, count]) => {
                      if (count === 0) return null
                      return (
                        <div
                          key={sev}
                          className="h-full"
                          style={{ width: `${(count / totalErrors) * 100}%`, backgroundColor: SEVERITY_COLORS[sev] }}
                        />
                      )
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">By Category</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {CATEGORIES.map((cat) => {
                  const count = categoryCounts[cat] || 0
                  return (
                    <div key={cat} className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground truncate pr-2">{cat}</span>
                      <span className="text-xs font-semibold text-foreground">{count}</span>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">Top Members</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(memberCounts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, count]) => (
                  <div key={name} className="flex items-center justify-between">
                    <span className="text-sm text-foreground">{name}</span>
                    <Badge variant="secondary" className="text-xs">{count}</Badge>
                  </div>
                ))}
                {Object.keys(memberCounts).length === 0 && (
                  <p className="text-xs text-muted-foreground text-center">No data yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ─── Log Error Screen ────────────────────────────────────────────────────────

function LogErrorScreen({
  teamMembers,
  onLogError,
  settings,
  setActiveAgentId,
}: {
  teamMembers: TeamMember[]
  onLogError: (error: ErrorLog, agentResult: Record<string, unknown> | null) => void
  settings: { defaultSlackChannel: string; defaultSupervisorEmail: string }
  setActiveAgentId: (id: string | null) => void
}) {
  const [formData, setFormData] = useState({
    team_member: '',
    category: '',
    date: '',
    description: '',
    is_repeat: false,
    repeat_context: '',
    member_email: '',
    supervisor_email: settings.defaultSupervisorEmail,
    slack_channel: settings.defaultSlackChannel,
    slack_handle: '',
  })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selectedMember = useMemo(
    () => teamMembers.find((m) => m.name === formData.team_member),
    [formData.team_member, teamMembers]
  )

  useEffect(() => {
    if (selectedMember) {
      setFormData((prev) => ({
        ...prev,
        member_email: selectedMember.email,
        slack_handle: selectedMember.slackHandle,
      }))
    }
  }, [selectedMember])

  const canSubmit = formData.team_member && formData.category && formData.date && formData.description

  const handleSubmit = async () => {
    if (!canSubmit) return
    setLoading(true)
    setError(null)
    setResult(null)
    setActiveAgentId(COMPLIANCE_AGENT_ID)

    const message = `Log procedural error:
Team Member: ${formData.team_member}
Category: ${formData.category}
Date: ${formData.date}
Description: ${formData.description}
Repeat Error: ${formData.is_repeat ? 'Yes - ' + formData.repeat_context : 'No'}
Severity Context: Based on category and repeat status

Notification Details:
- Send email to team member at: ${formData.member_email}
- Send email to supervisor at: ${formData.supervisor_email}
- Send Slack message to channel: ${formData.slack_channel}
- Team member Slack handle: ${formData.slack_handle}

Please process this error, determine severity, compose accountability reminder, and send notifications via Slack and Gmail.`

    try {
      const agentResult = await callAIAgent(message, COMPLIANCE_AGENT_ID)
      if (agentResult.success) {
        const data = agentResult?.response?.result || agentResult?.response || {}
        setResult(data as Record<string, unknown>)
        const notifStatus = (data as Record<string, unknown>)?.notification_status as Record<string, unknown> | undefined
        const newError: ErrorLog = {
          id: ((data as Record<string, unknown>)?.error_id as string) || generateId(),
          team_member: formData.team_member,
          category: formData.category,
          severity: ((data as Record<string, unknown>)?.severity as string) || 'MEDIUM',
          description: formData.description,
          date: formData.date,
          is_repeat: formData.is_repeat,
          escalation_required: !!((data as Record<string, unknown>)?.escalation_required),
          escalation_reason: ((data as Record<string, unknown>)?.escalation_reason as string) || '',
          notification_status: {
            slack_sent: !!(notifStatus?.slack_sent),
            email_sent: !!(notifStatus?.email_sent),
          },
          accountability_message: ((data as Record<string, unknown>)?.accountability_message as string) || '',
          corrective_action: ((data as Record<string, unknown>)?.corrective_action as string) || '',
          acknowledgment_deadline: ((data as Record<string, unknown>)?.acknowledgment_deadline as string) || '',
          logged_at: new Date().toISOString(),
        }
        onLogError(newError, data as Record<string, unknown>)
      } else {
        setError(agentResult?.error || 'Agent call failed. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error')
    }
    setActiveAgentId(null)
    setLoading(false)
  }

  const resetForm = () => {
    setFormData({
      team_member: '', category: '', date: '', description: '',
      is_repeat: false, repeat_context: '', member_email: '',
      supervisor_email: settings.defaultSupervisorEmail,
      slack_channel: settings.defaultSlackChannel, slack_handle: '',
    })
    setResult(null)
    setError(null)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>Log Procedural Error</h2>
        <p className="text-sm text-muted-foreground mt-1">Document a compliance violation and notify the team member via Slack and email</p>
      </div>

      {result && (
        <Alert className="border-border" style={{ backgroundColor: '#1FAD6E15', borderColor: '#1FAD6E40' }}>
          <FiCheckCircle className="h-4 w-4" style={{ color: '#1FAD6E' }} />
          <AlertTitle style={{ color: '#1FAD6E' }}>Error Logged Successfully</AlertTitle>
          <AlertDescription className="text-muted-foreground space-y-2">
            <div className="flex items-center gap-4 mt-2">
              <div className="flex items-center gap-1">
                <FiMessageSquare className="w-3 h-3" />
                <span className="text-xs">Slack: {(result?.notification_status as Record<string, unknown>)?.slack_sent ? 'Sent' : 'Pending'}</span>
              </div>
              <div className="flex items-center gap-1">
                <FiMail className="w-3 h-3" />
                <span className="text-xs">Email: {(result?.notification_status as Record<string, unknown>)?.email_sent ? 'Sent' : 'Pending'}</span>
              </div>
              <div>
                {severityBadge((result?.severity as string) || '')}
              </div>
            </div>
            {result?.accountability_message && (
              <div className="mt-3 p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                <p className="text-xs font-medium text-muted-foreground mb-1">Accountability Message</p>
                <p className="text-sm text-foreground">{result.accountability_message as string}</p>
              </div>
            )}
            {result?.corrective_action && (
              <div className="mt-2 p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                <p className="text-xs font-medium text-muted-foreground mb-1">Corrective Action</p>
                <p className="text-sm text-foreground">{result.corrective_action as string}</p>
              </div>
            )}
            {result?.acknowledgment_deadline && (
              <div className="mt-2 flex items-center gap-2">
                <FiClock className="w-3 h-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Acknowledgment Deadline: {result.acknowledgment_deadline as string}</span>
              </div>
            )}
            {result?.escalation_required && (
              <div className="mt-2 p-3 rounded-lg" style={{ backgroundColor: '#811D1D20', border: '1px solid #811D1D40' }}>
                <p className="text-xs font-medium" style={{ color: '#F87171' }}>Escalation Required</p>
                <p className="text-xs text-muted-foreground mt-1">{(result?.escalation_reason as string) || 'Supervisor has been notified.'}</p>
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-3" onClick={resetForm}>
              Log Another Error
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" className="border-destructive/50">
          <FiXCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}
            <Button variant="outline" size="sm" className="mt-2 ml-2" onClick={handleSubmit}>Retry</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base">Error Details</CardTitle>
          <CardDescription>Provide information about the procedural error</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="team_member">Team Member *</Label>
              <Select value={formData.team_member} onValueChange={(v) => setFormData((prev) => ({ ...prev, team_member: v }))}>
                <SelectTrigger><SelectValue placeholder="Select team member" /></SelectTrigger>
                <SelectContent>
                  {teamMembers.map((m) => (
                    <SelectItem key={m.id} value={m.name}>{m.name} - {m.role}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Error Category *</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFormData((prev) => ({ ...prev, category: cat }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border ${formData.category === cat ? 'border-transparent' : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/30'}`}
                  style={formData.category === cat ? { backgroundColor: '#1FAD6E', color: '#070F0C' } : {}}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              placeholder="Describe the procedural error in detail..."
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={4}
            />
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
            <Switch
              checked={formData.is_repeat}
              onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, is_repeat: checked }))}
            />
            <div>
              <Label className="text-sm font-medium">Repeat Error</Label>
              <p className="text-xs text-muted-foreground">Has this team member made this type of error before?</p>
            </div>
          </div>

          {formData.is_repeat && (
            <div className="space-y-2">
              <Label htmlFor="repeat_context">Repeat Context</Label>
              <Input
                id="repeat_context"
                placeholder="e.g., 3rd occurrence in 30 days, similar error on Jan 15..."
                value={formData.repeat_context}
                onChange={(e) => setFormData((prev) => ({ ...prev, repeat_context: e.target.value }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base">Notification Settings</CardTitle>
          <CardDescription>Configure how the team member and supervisor are notified</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="member_email">Team Member Email</Label>
              <Input
                id="member_email"
                type="email"
                placeholder="team.member@company.com"
                value={formData.member_email}
                onChange={(e) => setFormData((prev) => ({ ...prev, member_email: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="supervisor_email">Supervisor Email</Label>
              <Input
                id="supervisor_email"
                type="email"
                placeholder="supervisor@company.com"
                value={formData.supervisor_email}
                onChange={(e) => setFormData((prev) => ({ ...prev, supervisor_email: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slack_channel">Slack Channel</Label>
              <Input
                id="slack_channel"
                placeholder="#compliance-alerts"
                value={formData.slack_channel}
                onChange={(e) => setFormData((prev) => ({ ...prev, slack_channel: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slack_handle">Slack Handle</Label>
              <Input
                id="slack_handle"
                placeholder="@username"
                value={formData.slack_handle}
                onChange={(e) => setFormData((prev) => ({ ...prev, slack_handle: e.target.value }))}
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-3 pt-0">
          <Button variant="outline" onClick={resetForm} disabled={loading}>Clear</Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || loading}
            style={{ backgroundColor: '#1FAD6E', color: '#070F0C' }}
            className="font-semibold"
          >
            {loading ? (
              <><FiLoader className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
            ) : (
              <><FiAlertTriangle className="w-4 h-4 mr-2" /> Log Error & Notify</>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

// ─── Team Members Screen ─────────────────────────────────────────────────────

function TeamScreen({
  teamMembers,
  errors,
}: {
  teamMembers: TeamMember[]
  errors: ErrorLog[]
}) {
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)

  const memberStats = useMemo(() => {
    const stats: Record<string, { total: number; byCategory: Record<string, number>; bySeverity: Record<string, number>; repeats: number; recent: ErrorLog[] }> = {}
    teamMembers.forEach((m) => {
      stats[m.name] = { total: 0, byCategory: {}, bySeverity: {}, repeats: 0, recent: [] }
    })
    errors.forEach((e) => {
      if (!stats[e.team_member]) {
        stats[e.team_member] = { total: 0, byCategory: {}, bySeverity: {}, repeats: 0, recent: [] }
      }
      const s = stats[e.team_member]
      s.total++
      s.byCategory[e.category] = (s.byCategory[e.category] || 0) + 1
      const sev = e.severity?.toUpperCase() || 'LOW'
      s.bySeverity[sev] = (s.bySeverity[sev] || 0) + 1
      if (e.is_repeat) s.repeats++
      s.recent.push(e)
    })
    return stats
  }, [errors, teamMembers])

  const selectedMember = teamMembers.find((m) => m.id === selectedMemberId)
  const selectedStats = selectedMember ? memberStats[selectedMember.name] : null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>Team Members</h2>
        <p className="text-sm text-muted-foreground mt-1">View individual compliance performance and error history</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {teamMembers.map((member) => {
          const stats = memberStats[member.name] || { total: 0, repeats: 0, byCategory: {}, bySeverity: {} }
          const hasCritical = (stats.bySeverity?.CRITICAL || 0) > 0 || (stats.bySeverity?.HIGH || 0) > 0
          return (
            <Card
              key={member.id}
              className="border-border shadow-md cursor-pointer transition-all duration-200 hover:shadow-lg"
              style={{ backgroundColor: 'hsl(160, 30%, 6%)', borderColor: selectedMemberId === member.id ? '#1FAD6E' : undefined }}
              onClick={() => setSelectedMemberId(selectedMemberId === member.id ? null : member.id)}
            >
              <CardContent className="p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold" style={{ backgroundColor: '#1E3028', color: '#EFF3F1' }}>
                    {member.name.split(' ').map((n) => n[0]).join('')}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{member.name}</p>
                    <p className="text-xs text-muted-foreground">{member.role}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="text-center p-2 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                    <p className="text-lg font-bold text-foreground">{stats.total}</p>
                    <p className="text-xs text-muted-foreground">Errors</p>
                  </div>
                  <div className="text-center p-2 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                    <p className="text-lg font-bold text-foreground">{stats.repeats}</p>
                    <p className="text-xs text-muted-foreground">Repeats</p>
                  </div>
                  <div className="text-center p-2 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                    <div className="flex justify-center">
                      {hasCritical ? (
                        <FiTrendingDown className="w-5 h-5" style={{ color: '#F59E0B' }} />
                      ) : (
                        <FiTrendingUp className="w-5 h-5" style={{ color: '#20D475' }} />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">Trend</p>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">{member.email}</span>
                  <FiChevronRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {selectedMember && selectedStats && (
        <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)', borderColor: '#1FAD6E40' }}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold" style={{ backgroundColor: '#1FAD6E20', color: '#1FAD6E' }}>
                  {selectedMember.name.split(' ').map((n) => n[0]).join('')}
                </div>
                <div>
                  <CardTitle className="text-base">{selectedMember.name}</CardTitle>
                  <CardDescription>{selectedMember.role} | {selectedMember.email} | {selectedMember.slackHandle}</CardDescription>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedMemberId(null)}>
                <FiX className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Category Distribution</h4>
                <div className="space-y-2">
                  {CATEGORIES.map((cat) => {
                    const count = selectedStats.byCategory[cat] || 0
                    const pct = selectedStats.total > 0 ? (count / selectedStats.total) * 100 : 0
                    return (
                      <div key={cat}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-muted-foreground">{cat}</span>
                          <span className="text-xs font-semibold text-foreground">{count}</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#1E3028' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: '#1FAD6E' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Error Log</h4>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {selectedStats.recent.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No errors logged</p>
                    ) : (
                      selectedStats.recent.slice().reverse().map((err) => (
                        <div key={err.id} className="p-3 rounded-lg border border-border" style={{ backgroundColor: '#1E3028' }}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs text-muted-foreground">{err.date}</span>
                            {severityBadge(err.severity)}
                          </div>
                          <p className="text-xs text-foreground">{err.category}</p>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{err.description}</p>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ─── Reports Screen ──────────────────────────────────────────────────────────

function ReportsScreen({
  errors,
  setActiveAgentId,
}: {
  errors: ErrorLog[]
  setActiveAgentId: (id: string | null) => void
}) {
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)

  // Schedule state
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleToggling, setScheduleToggling] = useState(false)

  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result.success && Array.isArray(result.schedules)) {
        const found = result.schedules.find((s) => s.id === SCHEDULE_ID)
        if (found) setSchedule(found)
      }
    } catch (_e) { /* swallow */ }
    setScheduleLoading(false)
  }, [])

  const loadScheduleLogs = useCallback(async () => {
    try {
      const result = await getScheduleLogs(SCHEDULE_ID, { limit: 10 })
      if (result.success && Array.isArray(result.executions)) {
        setScheduleLogs(result.executions)
      }
    } catch (_e) { /* swallow */ }
  }, [])

  useEffect(() => {
    loadSchedules()
    loadScheduleLogs()
  }, [loadSchedules, loadScheduleLogs])

  const handleToggleSchedule = async () => {
    if (!schedule) return
    setScheduleToggling(true)
    try {
      if (schedule.is_active) {
        await pauseSchedule(SCHEDULE_ID)
      } else {
        await resumeSchedule(SCHEDULE_ID)
      }
      await loadSchedules()
    } catch (_e) { /* swallow */ }
    setScheduleToggling(false)
  }

  const handleGenerateReport = async () => {
    setLoading(true)
    setReportError(null)
    setReportData(null)
    setFileUrl(null)
    setActiveAgentId(PERFORMANCE_AGENT_ID)

    const message = `Generate weekly performance report for the following logged errors:\n${JSON.stringify(errors, null, 2)}\n\nAnalyze all entries, group by individual and category, identify patterns, and generate a comprehensive performance report.`

    try {
      const result = await callAIAgent(message, PERFORMANCE_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result || result?.response || {}
        setReportData(data as ReportData)
        const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs!.artifact_files : []
        if (files.length > 0 && files[0]?.file_url) {
          setFileUrl(files[0].file_url)
        }
      } else {
        setReportError(result?.error || 'Failed to generate report')
      }
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Network error')
    }
    setActiveAgentId(null)
    setLoading(false)
  }

  const breakdowns = Array.isArray(reportData?.individual_breakdowns) ? reportData!.individual_breakdowns! : []
  const categoryAnalysis = Array.isArray(reportData?.category_analysis) ? reportData!.category_analysis! : []
  const recommendations = Array.isArray(reportData?.recommendations) ? reportData!.recommendations! : []
  const roleFlags = Array.isArray(reportData?.role_transition_flags) ? reportData!.role_transition_flags! : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>Reports</h2>
          <p className="text-sm text-muted-foreground mt-1">Generate and view compliance performance reports</p>
        </div>
        <Button
          onClick={handleGenerateReport}
          disabled={loading || errors.length === 0}
          style={{ backgroundColor: '#1FAD6E', color: '#070F0C' }}
          className="font-semibold"
        >
          {loading ? <><FiLoader className="w-4 h-4 mr-2 animate-spin" /> Generating...</> : <><FiFileText className="w-4 h-4 mr-2" /> Generate Weekly Report</>}
        </Button>
      </div>

      {errors.length === 0 && !reportData && (
        <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
          <CardContent className="p-8 text-center">
            <FiFileText className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">Log some errors first before generating a report.</p>
          </CardContent>
        </Card>
      )}

      {reportError && (
        <Alert variant="destructive" className="border-destructive/50">
          <FiXCircle className="h-4 w-4" />
          <AlertTitle>Report Generation Failed</AlertTitle>
          <AlertDescription>{reportError}
            <Button variant="outline" size="sm" className="mt-2 ml-2" onClick={handleGenerateReport}>Retry</Button>
          </AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {reportData && !loading && (
        <div className="space-y-4">
          <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">{reportData.report_title || 'Weekly Performance Report'}</CardTitle>
                  <CardDescription>{reportData.report_period || 'Current Week'} | Generated: {reportData.generated_date || 'Today'}</CardDescription>
                </div>
                {fileUrl && (
                  <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <FiDownload className="w-4 h-4 mr-2" /> Download PDF
                    </Button>
                  </a>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="p-3 rounded-lg text-center" style={{ backgroundColor: '#1E3028' }}>
                  <p className="text-2xl font-bold text-foreground">{reportData.total_errors ?? 0}</p>
                  <p className="text-xs text-muted-foreground">Total Errors</p>
                </div>
                <div className="p-3 rounded-lg text-center" style={{ backgroundColor: '#1E3028' }}>
                  <p className="text-2xl font-bold text-foreground">{reportData.total_team_members_affected ?? 0}</p>
                  <p className="text-xs text-muted-foreground">Members Affected</p>
                </div>
                <div className="p-3 rounded-lg text-center" style={{ backgroundColor: '#1E3028' }}>
                  <p className="text-2xl font-bold text-foreground">{breakdowns.length}</p>
                  <p className="text-xs text-muted-foreground">Breakdowns</p>
                </div>
                <div className="p-3 rounded-lg text-center" style={{ backgroundColor: '#1E3028' }}>
                  <p className="text-2xl font-bold" style={{ color: roleFlags.length > 0 ? '#F59E0B' : '#20D475' }}>{roleFlags.length}</p>
                  <p className="text-xs text-muted-foreground">Role Flags</p>
                </div>
              </div>
              {reportData.executive_summary && (
                <div className="p-4 rounded-lg border border-border" style={{ backgroundColor: '#1E3028' }}>
                  <h4 className="text-sm font-semibold text-foreground mb-2">Executive Summary</h4>
                  {renderMarkdown(reportData.executive_summary)}
                </div>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="individuals" className="w-full">
            <TabsList className="w-full justify-start" style={{ backgroundColor: '#1E3028' }}>
              <TabsTrigger value="individuals">Individual Breakdowns</TabsTrigger>
              <TabsTrigger value="categories">Category Analysis</TabsTrigger>
              <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
              {roleFlags.length > 0 && <TabsTrigger value="flags">Role Flags</TabsTrigger>}
            </TabsList>

            <TabsContent value="individuals">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {breakdowns.map((bd, idx) => (
                  <Card key={idx} className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">{bd?.team_member || 'Unknown'}</CardTitle>
                      <CardDescription>
                        {bd?.total_errors ?? 0} errors | {bd?.repeat_error_count ?? 0} repeats | Trend: {bd?.trend || 'N/A'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {bd?.category_breakdown && typeof bd.category_breakdown === 'object' && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Categories</p>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(bd.category_breakdown).map(([cat, count]) => (
                              <Badge key={cat} variant="secondary" className="text-xs">{cat.replace(/_/g, ' ')}: {count as number}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {bd?.severity_distribution && typeof bd.severity_distribution === 'object' && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Severity</p>
                          <div className="flex gap-2 flex-wrap">
                            {Object.entries(bd.severity_distribution).map(([sev, count]) => (
                              <div key={sev} className="flex items-center gap-1">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: SEVERITY_COLORS[sev.toUpperCase()] || '#889E93' }} />
                                <span className="text-xs text-muted-foreground">{sev}: {count as number}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {bd?.evidence_summary && (
                        <div className="p-2 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Evidence</p>
                          <p className="text-xs text-foreground">{bd.evidence_summary}</p>
                        </div>
                      )}
                      {bd?.recommendation && (
                        <div className="p-2 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Recommendation</p>
                          <p className="text-xs text-foreground">{bd.recommendation}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {breakdowns.length === 0 && (
                  <p className="text-sm text-muted-foreground col-span-2 text-center py-6">No individual breakdowns available</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="categories">
              <div className="space-y-3">
                {categoryAnalysis.map((ca, idx) => (
                  <Card key={idx} className="border-border" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{ca?.category || 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">Most affected: {ca?.most_affected_member || 'N/A'} | Trend: {ca?.trend || 'N/A'}</p>
                        </div>
                        <Badge variant="secondary">{ca?.total_errors ?? 0} errors</Badge>
                      </div>
                      {ca?.key_finding && (
                        <p className="text-xs text-muted-foreground mt-2 p-2 rounded" style={{ backgroundColor: '#1E3028' }}>{ca.key_finding}</p>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {categoryAnalysis.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">No category analysis available</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="recommendations">
              <Card className="border-border" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
                <CardContent className="p-4">
                  <div className="space-y-3">
                    {recommendations.map((rec, idx) => (
                      <div key={idx} className="flex items-start gap-3 p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ backgroundColor: '#1FAD6E20', color: '#1FAD6E' }}>
                          {idx + 1}
                        </div>
                        <p className="text-sm text-foreground">{rec}</p>
                      </div>
                    ))}
                    {recommendations.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No recommendations available</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {roleFlags.length > 0 && (
              <TabsContent value="flags">
                <div className="space-y-3">
                  {roleFlags.map((flag, idx) => (
                    <Card key={idx} className="border-border" style={{ backgroundColor: 'hsl(160, 30%, 6%)', borderColor: '#F59E0B40' }}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <FiAlertTriangle className="w-4 h-4" style={{ color: '#F59E0B' }} />
                          <p className="text-sm font-semibold text-foreground">{flag?.team_member || 'Unknown'}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mb-1">Reason: {flag?.reason || 'N/A'}</p>
                        {flag?.supporting_evidence && (
                          <p className="text-xs text-muted-foreground p-2 rounded" style={{ backgroundColor: '#1E3028' }}>{flag.supporting_evidence}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            )}
          </Tabs>
        </div>
      )}

      <Separator />

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FiClock className="w-4 h-4" style={{ color: '#1FAD6E' }} />
            Schedule Management
          </CardTitle>
          <CardDescription>Automated report generation schedule</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {scheduleLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-6 w-3/4" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
                  <div>
                    <p className="text-sm font-medium text-foreground">Report Schedule</p>
                    <p className="text-xs text-muted-foreground">{cronToHuman('0 9 * * 1')} (America/New_York)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {schedule?.is_active ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#1FAD6E20', color: '#1FAD6E', border: '1px solid #1FAD6E40' }}>Active</span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#F59E0B20', color: '#F59E0B', border: '1px solid #F59E0B40' }}>Paused</span>
                    )}
                  </div>
                </div>

                {schedule?.next_run_time && (
                  <div className="flex items-center gap-2 text-sm">
                    <FiCalendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Next run:</span>
                    <span className="text-foreground font-medium">{new Date(schedule.next_run_time).toLocaleString()}</span>
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleSchedule}
                  disabled={scheduleToggling || !schedule}
                  className="w-full"
                >
                  {scheduleToggling ? (
                    <><FiLoader className="w-3 h-3 mr-2 animate-spin" /> Updating...</>
                  ) : schedule?.is_active ? (
                    <><FiPause className="w-3 h-3 mr-2" /> Pause Schedule</>
                  ) : (
                    <><FiPlay className="w-3 h-3 mr-2" /> Resume Schedule</>
                  )}
                </Button>
              </div>

              <div>
                <p className="text-sm font-medium text-foreground mb-2">Run History</p>
                <ScrollArea className="h-[160px]">
                  {scheduleLogs.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No execution logs yet</p>
                  ) : (
                    <div className="space-y-2">
                      {scheduleLogs.map((log) => (
                        <div key={log.id} className="flex items-center justify-between p-2 rounded-lg text-xs" style={{ backgroundColor: '#1E3028' }}>
                          <div className="flex items-center gap-2">
                            {log.success ? (
                              <FiCheckCircle className="w-3 h-3" style={{ color: '#20D475' }} />
                            ) : (
                              <FiXCircle className="w-3 h-3" style={{ color: '#811D1D' }} />
                            )}
                            <span className="text-muted-foreground">{new Date(log.executed_at).toLocaleString()}</span>
                          </div>
                          <span className={log.success ? 'text-foreground' : 'text-red-400'}>{log.success ? 'Success' : 'Failed'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Settings Screen ─────────────────────────────────────────────────────────

function SettingsScreen({
  teamMembers,
  setTeamMembers,
  settings,
  setSettings,
}: {
  teamMembers: TeamMember[]
  setTeamMembers: React.Dispatch<React.SetStateAction<TeamMember[]>>
  settings: { defaultSlackChannel: string; defaultSupervisorEmail: string; repeatThresholdDays: number }
  setSettings: React.Dispatch<React.SetStateAction<{ defaultSlackChannel: string; defaultSupervisorEmail: string; repeatThresholdDays: number }>>
}) {
  const [newMember, setNewMember] = useState({ name: '', email: '', slackHandle: '', role: '' })
  const [showAddForm, setShowAddForm] = useState(false)

  const addMember = () => {
    if (!newMember.name || !newMember.email) return
    const member: TeamMember = {
      id: Math.random().toString(36).substring(2, 10),
      ...newMember,
    }
    setTeamMembers((prev) => [...prev, member])
    setNewMember({ name: '', email: '', slackHandle: '', role: '' })
    setShowAddForm(false)
  }

  const removeMember = (id: string) => {
    setTeamMembers((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight" style={{ letterSpacing: '-0.01em' }}>Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure team roster, notification defaults, and escalation rules</p>
      </div>

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Team Roster</CardTitle>
              <CardDescription>Manage team members for error logging</CardDescription>
            </div>
            <Button size="sm" onClick={() => setShowAddForm(!showAddForm)} style={{ backgroundColor: '#1FAD6E', color: '#070F0C' }}>
              <FiPlus className="w-3 h-3 mr-1" /> Add Member
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {showAddForm && (
            <div className="p-4 rounded-lg border border-border space-y-3" style={{ backgroundColor: '#1E3028' }}>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Name *</Label>
                  <Input
                    placeholder="Full Name"
                    value={newMember.name}
                    onChange={(e) => setNewMember((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email *</Label>
                  <Input
                    type="email"
                    placeholder="email@company.com"
                    value={newMember.email}
                    onChange={(e) => setNewMember((prev) => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Slack Handle</Label>
                  <Input
                    placeholder="@handle"
                    value={newMember.slackHandle}
                    onChange={(e) => setNewMember((prev) => ({ ...prev, slackHandle: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Role</Label>
                  <Input
                    placeholder="Job Role"
                    value={newMember.role}
                    onChange={(e) => setNewMember((prev) => ({ ...prev, role: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>Cancel</Button>
                <Button size="sm" onClick={addMember} disabled={!newMember.name || !newMember.email} style={{ backgroundColor: '#1FAD6E', color: '#070F0C' }}>Save</Button>
              </div>
            </div>
          )}

          <ScrollArea className="h-[320px]">
            <div className="space-y-2">
              {teamMembers.map((member) => (
                <div key={member.id} className="flex items-center justify-between p-3 rounded-lg border border-border" style={{ backgroundColor: '#1E3028' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ backgroundColor: '#1FAD6E20', color: '#1FAD6E' }}>
                      {member.name.split(' ').map((n) => n[0]).join('')}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{member.name}</p>
                      <p className="text-xs text-muted-foreground">{member.role} | {member.email} | {member.slackHandle}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => removeMember(member.id)} className="text-muted-foreground hover:text-destructive">
                    <FiTrash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base">Default Notification Channels</CardTitle>
          <CardDescription>Pre-fill these values when logging new errors</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="defaultSlack">Default Slack Channel</Label>
              <Input
                id="defaultSlack"
                placeholder="#compliance-alerts"
                value={settings.defaultSlackChannel}
                onChange={(e) => setSettings((prev) => ({ ...prev, defaultSlackChannel: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultSupervisor">Default Supervisor Email</Label>
              <Input
                id="defaultSupervisor"
                type="email"
                placeholder="supervisor@company.com"
                value={settings.defaultSupervisorEmail}
                onChange={(e) => setSettings((prev) => ({ ...prev, defaultSupervisorEmail: e.target.value }))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base">Escalation Rules</CardTitle>
          <CardDescription>Configure when errors trigger automatic escalation</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="threshold">Repeat Error Timeframe (days)</Label>
            <Input
              id="threshold"
              type="number"
              min={1}
              max={365}
              value={settings.repeatThresholdDays}
              onChange={(e) => setSettings((prev) => ({ ...prev, repeatThresholdDays: parseInt(e.target.value) || 30 }))}
            />
            <p className="text-xs text-muted-foreground">Errors by the same team member in the same category within this many days are flagged as repeats.</p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-md" style={{ backgroundColor: 'hsl(160, 30%, 6%)' }}>
        <CardHeader>
          <CardTitle className="text-base">Report Schedule</CardTitle>
          <CardDescription>Weekly performance report generation</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 p-3 rounded-lg" style={{ backgroundColor: '#1E3028' }}>
            <FiClock className="w-5 h-5" style={{ color: '#1FAD6E' }} />
            <div>
              <p className="text-sm font-medium text-foreground">{cronToHuman('0 9 * * 1')}</p>
              <p className="text-xs text-muted-foreground">Timezone: America/New_York</p>
            </div>
            <span className="ml-auto inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#1FAD6E20', color: '#1FAD6E', border: '1px solid #1FAD6E40' }}>
              Configured
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  const [activeScreen, setActiveScreen] = useState('dashboard')
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [errors, setErrors] = useState<ErrorLog[]>([])
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(DEFAULT_TEAM)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [settings, setSettings] = useState({
    defaultSlackChannel: '#compliance-alerts',
    defaultSupervisorEmail: 'supervisor@shipguard.com',
    repeatThresholdDays: 30,
  })

  useEffect(() => {
    if (sampleDataOn) {
      setErrors(SAMPLE_ERRORS)
    } else {
      setErrors([])
    }
  }, [sampleDataOn])

  const handleLogError = useCallback((error: ErrorLog, _agentResult: Record<string, unknown> | null) => {
    setErrors((prev) => [...prev, error])
  }, [])

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans">
        <div className="flex h-screen overflow-hidden">
          <SidebarNav activeScreen={activeScreen} onNavigate={setActiveScreen} />

          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Top Bar */}
            <div className="h-14 border-b border-border flex items-center justify-between px-6 shrink-0" style={{ backgroundColor: 'hsl(160, 30%, 5%)' }}>
              <div className="flex items-center gap-2">
                {activeAgentId && (
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#1FAD6E' }} />
                    <span className="text-muted-foreground">
                      {activeAgentId === COMPLIANCE_AGENT_ID ? 'Compliance Monitor' : 'Performance Report'} Agent active
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor="sampleToggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch
                  id="sampleToggle"
                  checked={sampleDataOn}
                  onCheckedChange={setSampleDataOn}
                />
              </div>
            </div>

            {/* Main Content */}
            <ScrollArea className="flex-1">
              <div className="p-6">
                {activeScreen === 'dashboard' && (
                  <DashboardScreen
                    errors={errors}
                    onNavigate={setActiveScreen}
                    activeAgentId={activeAgentId}
                  />
                )}
                {activeScreen === 'log-error' && (
                  <LogErrorScreen
                    teamMembers={teamMembers}
                    onLogError={handleLogError}
                    settings={settings}
                    setActiveAgentId={setActiveAgentId}
                  />
                )}
                {activeScreen === 'team' && (
                  <TeamScreen
                    teamMembers={teamMembers}
                    errors={errors}
                  />
                )}
                {activeScreen === 'reports' && (
                  <ReportsScreen
                    errors={errors}
                    setActiveAgentId={setActiveAgentId}
                  />
                )}
                {activeScreen === 'settings' && (
                  <SettingsScreen
                    teamMembers={teamMembers}
                    setTeamMembers={setTeamMembers}
                    settings={settings}
                    setSettings={setSettings}
                  />
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
