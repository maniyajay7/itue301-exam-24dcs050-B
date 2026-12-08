const STATUS_CLASS_MAP = {
  booked: 'status-pill status-booked',
  'in-transit': 'status-pill status-in-transit',
  'out-for-delivery': 'status-pill status-out-for-delivery',
  delivered: 'status-pill status-delivered',
  cancelled: 'status-pill status-cancelled',
};

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const pillClass = STATUS_CLASS_MAP[status] || 'status-pill status-cancelled';

  return (
    <article className="parcel-card">
      <div className="parcel-card-top">
        <div>
          <span className="meta-label">Tracking ID</span>
          <div className="tracking-id">{trackingId}</div>
        </div>
        <div className="badge-row">
          {serviceType === 'express' && <span className="express-tag">EXPRESS</span>}
          <span className={pillClass}>{status}</span>
        </div>
      </div>

      <div className="parcel-meta">
        <div>
          <span className="meta-label">Destination</span>
          <span className="meta-value">{destinationCity}</span>
        </div>
        <div>
          <span className="meta-label">Weight</span>
          <span className="meta-value">{weightKg} kg</span>
        </div>
        <div>
          <span className="meta-label">Service</span>
          <span className="meta-value" style={{ textTransform: 'capitalize' }}>
            {serviceType}
          </span>
        </div>
        <div>
          <span className="meta-label">Current State</span>
          <span className="meta-value" style={{ textTransform: 'capitalize' }}>
            {status.replace(/-/g, ' ')}
          </span>
        </div>
      </div>

      <div className="parcel-card-footer">
        <div>
          <span className="meta-label">Total Charge</span>
          <div className="charge-figure">₹{charge}</div>
        </div>

        {status === 'booked' && typeof onCancel === 'function' && (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onCancel(trackingId)}
          >
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}
