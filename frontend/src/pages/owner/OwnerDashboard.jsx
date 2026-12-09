import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import { maintenanceApi } from '../../api/maintenanceApi'
import { paymentApi } from '../../api/paymentApi'
import { propertyApi } from '../../api/propertyApi'
import { tenantApi } from '../../api/tenantApi'
import {
  DataTable,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  StatCard,
  StatusBadge,
  formatCurrency,
  formatDate,
} from '../../components/common'

export function OwnerDashboard() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadOverview() {
    setLoading(true)
    setError('')
    try {
      const [propertyResult, tenantResult, agreementResult, paymentResult, maintenanceResult] = await Promise.all([
        propertyApi.list(),
        tenantApi.list(),
        agreementApi.list(),
        paymentApi.list(),
        maintenanceApi.list(),
      ])
      setOverview({
        properties: propertyResult.data,
        tenants: tenantResult.data,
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
    loadOverview()
  }, [])

  const properties = overview?.properties || []
  const agreements = overview?.agreements || []
  const payments = overview?.payments || []
  const pending = payments.filter((payment) => payment.status === 'Pending')
  const overdue = payments.filter((payment) => payment.status === 'Overdue')

  return (
    <>
      <PageHeader
        eyebrow="OWNER WORKSPACE"
        title="Your properties, in good hands."
        description="A thoughtful overview of your rentals, people, and day-to-day operations."
      />
      <ErrorBanner message={error} onRetry={loadOverview} />
      {loading ? <LoadingBlock label="Bringing your portfolio together…" /> : (
        <>
          <section className="stats-grid stats-grid-wide">
            <StatCard label="Properties" value={properties.length} note="In your portfolio" icon="building" />
            <StatCard label="Occupied" value={properties.filter((item) => item.status === 'Occupied').length} note="Currently rented" icon="home" tone="blue" />
            <StatCard label="Available" value={properties.filter((item) => item.status === 'Available').length} note="Ready to rent" icon="chart" tone="green" />
            <StatCard label="Tenants" value={overview?.tenants.length || 0} note="Profiles you manage" icon="users" tone="amber" />
            <StatCard label="Active agreements" value={agreements.filter((item) => item.status === 'Active').length} note="Current contracts" icon="file" />
            <StatCard label="Pending rent" value={pending.length} note={formatCurrency(pending.reduce((sum, item) => sum + Number(item.amount || 0), 0))} icon="card" tone="amber" />
            <StatCard label="Overdue rent" value={overdue.length} note={formatCurrency(overdue.reduce((sum, item) => sum + Number(item.amount || 0), 0))} icon="card" tone="red" />
            <StatCard label="Maintenance" value={overview?.maintenance.length || 0} note="Open and past requests" icon="wrench" tone="blue" />
          </section>

          <section className="dashboard-columns">
            <div className="panel">
              <div className="panel-heading">
                <div><span className="eyebrow">LATEST</span><h2>Rental agreements</h2></div>
                <Link className="text-link" to="/owner/agreements">View all <span>→</span></Link>
              </div>
              <DataTable
                columns={[
                  { key: 'id', label: 'AGREEMENT', render: (item) => `AG-${String(item.id).padStart(4, '0')}` },
                  { key: 'property_id', label: 'PROPERTY', render: (item) => `#${item.property_id}` },
                  { key: 'end_date', label: 'ENDS', render: (item) => formatDate(item.end_date) },
                  { key: 'status', label: 'STATUS', render: (item) => <StatusBadge status={item.status} /> },
                ]}
                rows={[...agreements].slice(0, 5)}
                emptyTitle="No agreements yet"
                emptyText="Create your first rental agreement to see it here."
              />
            </div>
            <div className="side-summary">
              <div className="summary-intro">
                <span className="summary-icon"><span className="summary-orbit" /><span className="summary-house">⌂</span></span>
                <div><span className="eyebrow">PORTFOLIO PULSE</span><h2>Small details, well managed.</h2></div>
              </div>
              <p>Keep an eye on rent and maintenance so you can focus on the bigger picture.</p>
              <div className="pulse-row"><span><i className="pulse-dot dot-amber" />Pending rent</span><strong>{pending.length}</strong></div>
              <div className="pulse-row"><span><i className="pulse-dot dot-red" />Overdue rent</span><strong>{overdue.length}</strong></div>
              <div className="pulse-row"><span><i className="pulse-dot dot-blue" />Maintenance requests</span><strong>{overview?.maintenance.length || 0}</strong></div>
              <Link to="/owner/payments" className="summary-link">Review payments <span>→</span></Link>
            </div>
          </section>
        </>
      )}
    </>
  )
}
