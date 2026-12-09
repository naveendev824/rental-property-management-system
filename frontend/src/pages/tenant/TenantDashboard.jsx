import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import { maintenanceApi } from '../../api/maintenanceApi'
import { paymentApi } from '../../api/paymentApi'
import {
  DataTable,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  StatCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatMonth,
} from '../../components/common'
import { useAuth } from '../../context/AuthContext'

export function TenantDashboard() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [today] = useState(() => new Date().toISOString().slice(0, 10))

  async function loadSummary() {
    setLoading(true)
    setError('')
    try {
      const [agreementResult, paymentResult, maintenanceResult] = await Promise.all([
        agreementApi.mine(),
        paymentApi.mine(),
        maintenanceApi.mine(),
      ])
      setSummary({
        agreements: agreementResult.data,
        payments: paymentResult.data,
        maintenance: maintenanceResult.data,
      })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSummary()
  }, [])

  const agreements = summary?.agreements || []
  const payments = summary?.payments || []
  const requests = summary?.maintenance || []
  const currentAgreement = agreements.find((agreement) =>
    agreement.status === 'Active' && agreement.start_date <= today && agreement.end_date >= today
  )
  const upcomingRent = payments.find((payment) => payment.status === 'Pending' || payment.status === 'Overdue')

  return (
    <>
      <PageHeader
        eyebrow="TENANT HOME"
        title={`Welcome${user?.name ? `, ${user.name.split(' ')[0]}` : ''}.`}
        description="Your rental details and requests, together in one place."
      />
      <ErrorBanner message={error} onRetry={loadSummary} />
      {loading ? <LoadingBlock label="Loading your rental overview…" /> : (
        <>
          <section className="stats-grid">
            <StatCard label="Current home" value={currentAgreement ? `Property #${currentAgreement.property_id}` : '—'} note={currentAgreement ? `Agreement AG-${String(currentAgreement.id).padStart(4, '0')}` : 'No active agreement'} icon="home" />
            <StatCard label="Monthly rent" value={currentAgreement ? formatCurrency(currentAgreement.monthly_rent) : '—'} note={currentAgreement ? `Due on day ${currentAgreement.rent_due_day}` : 'Shown when you have an active agreement'} icon="card" tone="blue" />
            <StatCard label="Next rent record" value={upcomingRent ? formatMonth(upcomingRent.payment_month) : '—'} note={upcomingRent ? upcomingRent.status : 'No pending records'} icon="calendar" tone={upcomingRent?.status === 'Overdue' ? 'red' : 'amber'} />
            <StatCard label="Maintenance requests" value={requests.length} note={`${requests.filter((request) => request.status === 'Submitted' || request.status === 'In Progress').length} need attention`} icon="wrench" tone="green" />
          </section>
          <section className="dashboard-columns">
            <div className="panel">
              <div className="panel-heading">
                <div><span className="eyebrow">YOUR RENTAL</span><h2>Agreements</h2></div>
                <Link className="text-link" to="/tenant/agreements">View all <span>→</span></Link>
              </div>
              <DataTable
                columns={[
                  { key: 'id', label: 'AGREEMENT', render: (item) => `AG-${String(item.id).padStart(4, '0')}` },
                  { key: 'property_id', label: 'PROPERTY', render: (item) => `Property #${item.property_id}` },
                  { key: 'end_date', label: 'ENDS', render: (item) => formatDate(item.end_date) },
                  { key: 'status', label: 'STATUS', render: (item) => <StatusBadge status={item.status} /> },
                ]}
                rows={agreements.slice(0, 4)}
                emptyTitle="No agreements to show"
                emptyText="Your rental agreements will appear here."
              />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <div><span className="eyebrow">RECENT ACTIVITY</span><h2>Maintenance</h2></div>
                <Link className="text-link" to="/tenant/maintenance">View all <span>→</span></Link>
              </div>
              <DataTable
                columns={[
                  { key: 'title', label: 'REQUEST' },
                  { key: 'priority', label: 'PRIORITY', render: (item) => <StatusBadge status={item.priority} /> },
                  { key: 'status', label: 'STATUS', render: (item) => <StatusBadge status={item.status} /> },
                ]}
                rows={requests.slice(0, 4)}
                emptyTitle="No requests yet"
                emptyText="Create a maintenance request if something needs attention."
              />
            </div>
          </section>
        </>
      )}
    </>
  )
}
