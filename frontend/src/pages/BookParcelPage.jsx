import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('2');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdParcel, setCreatedParcel] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadHubs() {
      try {
        const { data } = await apiRequest('/api/v1/hubs');
        if (!active) return;
        const hubList = data.hubs || [];
        setHubs(hubList);
        const firstActive = hubList.find((h) => h.isOperational) || hubList[0];
        if (firstActive) {
          setOriginHubId(firstActive._id);
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to load origin hubs');
      } finally {
        if (active) setHubsLoading(false);
      }
    }
    loadHubs();
    return () => {
      active = false;
    };
  }, []);

  // Derive estimated charge cleanly during render without duplicate state
  const numericWeight = Number(weightKg);
  const isWeightValid = Number.isFinite(numericWeight) && numericWeight >= 0.1 && numericWeight <= 30;
  const baseCost = isWeightValid ? 50 + 20 * numericWeight : 0;
  const estimatedCharge = isWeightValid
    ? Math.round(baseCost * (serviceType === 'express' ? 1.5 : 1))
    : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setCreatedParcel(null);

    if (!isWeightValid) {
      setError('Weight must be between 0.1 kg and 30 kg.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiRequest('/api/v1/parcels', {
        method: 'POST',
        token,
        body: {
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: numericWeight,
          serviceType,
        },
        onUnauthorized: () => {
          logout();
          navigate('/', { replace: true });
        },
      });
      setCreatedParcel(data.parcel);
      setDestinationCity('');
    } catch (err) {
      setError(err.message || 'Unable to book parcel');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book a Parcel</h1>
          <p className="page-subtitle">
            Schedule an insured standard or priority express courier from an operational hub.
          </p>
        </div>
        <Link to="/my-parcels" className="btn btn-outline">
          View My Parcels
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {createdParcel && (
        <div className="alert alert-success">
          Parcel booked successfully! Tracking ID:{' '}
          <strong className="tracking-id">{createdParcel.trackingId}</strong> — Confirmed Charge: ₹
          {createdParcel.charge}
        </div>
      )}

      <div className="booking-grid">
        <form className="card form-stack" onSubmit={handleSubmit}>
          <div>
            <label className="field-label" htmlFor="origin-hub">
              Origin Dispatch Hub
            </label>
            <select
              id="origin-hub"
              className="select"
              required
              disabled={hubsLoading}
              value={originHubId}
              onChange={(e) => setOriginHubId(e.target.value)}
            >
              {hubsLoading && <option value="">Loading hubs...</option>}
              {hubs.map((hub) => (
                <option key={hub._id} value={hub._id}>
                  {hub.name} ({hub.city} - {hub.pincode})
                  {!hub.isOperational ? ' [Non-Operational]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="destination-city">
              Destination City
            </label>
            <input
              id="destination-city"
              className="input"
              type="text"
              required
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              placeholder="e.g. Bengaluru, Mumbai, New Delhi"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="parcel-weight">
              Parcel Weight (kg)
            </label>
            <input
              id="parcel-weight"
              className="input"
              type="number"
              step="0.1"
              min="0.1"
              max="30"
              required
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </div>

          <div>
            <span className="field-label">Service Tier</span>
            <div className="service-options">
              <label className={`service-option ${serviceType === 'standard' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="serviceType"
                  value="standard"
                  checked={serviceType === 'standard'}
                  onChange={(e) => setServiceType(e.target.value)}
                />
                <strong>Standard Surface</strong>
                <span className="meta-label">Base fare ₹50 + ₹20/kg</span>
              </label>

              <label className={`service-option ${serviceType === 'express' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="serviceType"
                  value="express"
                  checked={serviceType === 'express'}
                  onChange={(e) => setServiceType(e.target.value)}
                />
                <strong>Priority Express (1.5x)</strong>
                <span className="meta-label">Next-day air &amp; SMS priority</span>
              </label>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting || hubsLoading}>
            {submitting ? 'Confirming Booking...' : 'Confirm Booking'}
          </button>
        </form>

        <aside className="estimate-box" aria-live="polite">
          <div className="stat-label" style={{ color: '#94a3b8' }}>
            Live Fare Calculator
          </div>
          <div className="estimate-amount">
            Estimated charge: ₹{isWeightValid ? estimatedCharge : '--'}
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#cbd5e1' }}>
            Final tariff is calculated and verified server-side upon dispatch confirmation.
          </p>

          <div className="estimate-breakdown">
            <div>Base booking fee: ₹50</div>
            <div>
              Weight rate ({isWeightValid ? `${numericWeight} kg` : 'invalid'} × ₹20): ₹
              {isWeightValid ? Math.round(20 * numericWeight) : '--'}
            </div>
            <div>Multiplier ({serviceType}): {serviceType === 'express' ? '1.5×' : '1.0×'}</div>
          </div>
        </aside>
      </div>
    </section>
  );
}
