import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

const FORWARD_TRANSITIONS = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered',
};

const PIPELINE_STEPS = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export default function AgentPanel() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [cacheHeader, setCacheHeader] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  function handleAuthFailure() {
    logout();
    navigate('/', { replace: true });
  }

  useEffect(() => {
    if (!token || role !== 'agent') return undefined;
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [hubRes, parcelRes] = await Promise.all([
          apiRequest('/api/v1/hubs'),
          apiRequest('/api/v1/parcels', {
            token,
            onUnauthorized: handleAuthFailure,
          }),
        ]);
        if (!active) return;
        setHubs(hubRes.data.hubs || []);
        setCacheHeader(hubRes.headers.get('X-Cache') || '');
        setParcels(parcelRes.data.parcels || []);
      } catch (err) {
        if (active && err.status !== 401) {
          setError(err.message || 'Unable to load agent operations');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [token, role]);

  if (role !== 'agent') {
    return <Navigate to="/my-parcels" replace />;
  }

  async function handleToggleHub(hub) {
    setBusyId(hub._id);
    setError('');
    setFeedback('');
    try {
      const { data } = await apiRequest(`/api/v1/hubs/${hub._id}`, {
        method: 'PATCH',
        token,
        body: { isOperational: !hub.isOperational },
        onUnauthorized: handleAuthFailure,
      });
      setHubs((prev) => prev.map((item) => (item._id === hub._id ? data.hub : item)));
      setFeedback(
        `Updated "${data.hub.name}" to ${data.hub.isOperational ? 'Operational' : 'Non-Operational'} and invalidated hubs cache.`
      );
    } catch (err) {
      setError(err.message || 'Failed to update hub status');
    } finally {
      setBusyId('');
    }
  }

  async function handleAdvanceParcel(parcel) {
    const nextStatus = FORWARD_TRANSITIONS[parcel.status];
    if (!nextStatus) return;

    setBusyId(parcel._id);
    setError('');
    setFeedback('');
    try {
      const { data } = await apiRequest(`/api/v1/parcels/${parcel._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
        onUnauthorized: handleAuthFailure,
      });
      setParcels((prev) => prev.map((item) => (item._id === parcel._id ? data.parcel : item)));
      setFeedback(`Parcel ${parcel.trackingId} advanced from "${parcel.status}" to "${nextStatus}".`);
    } catch (err) {
      setError(err.message || 'Failed to advance parcel status');
    } finally {
      setBusyId('');
    }
  }

  const operationalHubs = hubs.filter((h) => h.isOperational).length;
  const pendingDispatch = parcels.filter((p) => FORWARD_TRANSITIONS[p.status]).length;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Agent Operations Panel</h1>
          <p className="page-subtitle">
            Manage courier hub availability, cache invalidation, and forward-only dispatch milestones.
          </p>
        </div>
        {cacheHeader && (
          <span className="status-pill status-booked">Hubs X-Cache: {cacheHeader}</span>
        )}
      </div>

      <div className="stats-strip">
        <div className="stat-card">
          <div className="stat-label">Operational Hubs</div>
          <div className="stat-value">
            {operationalHubs} / {hubs.length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Network Parcels</div>
          <div className="stat-value">{parcels.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Actionable Shipments</div>
          <div className="stat-value">{pendingDispatch}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Transition Policy</div>
          <div className="stat-value" style={{ fontSize: '0.95rem', marginTop: '0.55rem' }}>
            {PIPELINE_STEPS.join(' -> ')}
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="card page-loader">Synchronizing agent dispatch state...</div>
      ) : (
        <>
          <div className="agent-section">
            <h2 style={{ marginBottom: '0.75rem', fontSize: '1.15rem' }}>Hub Availability Matrix</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hub Name</th>
                    <th>City</th>
                    <th>Pincode</th>
                    <th>Operational Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {hubs.map((hub) => (
                    <tr key={hub._id}>
                      <td>
                        <strong>{hub.name}</strong>
                      </td>
                      <td>{hub.city}</td>
                      <td className="tracking-id">{hub.pincode}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            hub.isOperational ? 'status-delivered' : 'status-cancelled'
                          }`}
                        >
                          {hub.isOperational ? 'Operational' : 'Maintenance'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={busyId === hub._id}
                          onClick={() => handleToggleHub(hub)}
                        >
                          {busyId === hub._id
                            ? 'Updating...'
                            : hub.isOperational
                              ? 'Mark Non-Operational'
                              : 'Activate Hub'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="agent-section">
            <h2 style={{ marginBottom: '0.75rem', fontSize: '1.15rem' }}>
              Parcel Dispatch Queue (Forward-Only Progression)
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tracking ID</th>
                    <th>Customer</th>
                    <th>Route</th>
                    <th>Tier / Charge</th>
                    <th>Status</th>
                    <th>Next Milestone</th>
                  </tr>
                </thead>
                <tbody>
                  {parcels.map((parcel) => {
                    const nextStep = FORWARD_TRANSITIONS[parcel.status];
                    return (
                      <tr key={parcel._id}>
                        <td className="tracking-id">{parcel.trackingId}</td>
                        <td>{parcel.customerId?.name || 'Customer'}</td>
                        <td>
                          {parcel.originHubId?.city || 'Hub'} {'->'} {parcel.destinationCity}
                        </td>
                        <td>
                          {parcel.serviceType} (₹{parcel.charge})
                        </td>
                        <td>
                          <span className={`status-pill status-${parcel.status}`}>
                            {parcel.status}
                          </span>
                        </td>
                        <td>
                          {nextStep ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}
                              disabled={busyId === parcel._id}
                              onClick={() => handleAdvanceParcel(parcel)}
                            >
                              {busyId === parcel._id ? 'Saving...' : `Move to ${nextStep}`}
                            </button>
                          ) : (
                            <span className="meta-label">Finalized</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
