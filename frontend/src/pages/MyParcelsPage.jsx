import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

const STATUS_OPTIONS = ['All', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    let active = true;

    async function fetchParcels() {
      setLoading(true);
      setError('');
      try {
        const { data } = await apiRequest('/api/v1/parcels/my', {
          token,
          onUnauthorized: () => {
            logout();
            navigate('/', { replace: true });
          },
        });
        if (active) {
          setParcels(data.parcels || []);
        }
      } catch (err) {
        if (active && err.status !== 401) {
          setError('Unable to load your parcels. Please try again.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchParcels();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  async function handleCancelParcel(trackingId) {
    setActionError('');
    const target = parcels.find((item) => item.trackingId === trackingId);
    if (!target) return;

    try {
      const { data } = await apiRequest(`/api/v1/parcels/${target._id}/cancel`, {
        method: 'PATCH',
        token,
        onUnauthorized: () => {
          logout();
          navigate('/', { replace: true });
        },
      });
      setParcels((prev) =>
        prev.map((item) => (item._id === target._id ? data.parcel : item))
      );
    } catch (err) {
      setActionError(err.message || 'Unable to cancel parcel');
    }
  }

  const visibleParcels =
    statusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  const activeCount = parcels.filter((p) =>
    ['booked', 'in-transit', 'out-for-delivery'].includes(p.status)
  ).length;
  const deliveredCount = parcels.filter((p) => p.status === 'delivered').length;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Parcels</h1>
          <p className="page-subtitle">
            Track live courier progress, filter by milestone, or cancel un-dispatched bookings.
          </p>
        </div>

        <div className="filter-group">
          <label className="field-label" htmlFor="status-filter" style={{ marginBottom: 0 }}>
            Filter Status:
          </label>
          <select
            id="status-filter"
            className="select"
            style={{ width: 'auto', minWidth: '175px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="stats-strip">
        <div className="stat-card">
          <div className="stat-label">Total Bookings</div>
          <div className="stat-value">{parcels.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Shipments</div>
          <div className="stat-value">{activeCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Delivered</div>
          <div className="stat-value">{deliveredCount}</div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}

      {loading ? (
        <div className="card page-loader">Loading your shipments...</div>
      ) : visibleParcels.length === 0 ? (
        <div className="card empty-state">
          <p style={{ marginTop: 0 }}>No parcels found for "{statusFilter}".</p>
          <Link to="/book" className="btn btn-primary">
            Book a New Parcel
          </Link>
        </div>
      ) : (
        <div className="parcel-grid">
          {visibleParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id || parcel.trackingId}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancelParcel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
