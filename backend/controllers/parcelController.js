const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');

const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

function computeParcelCharge(weightKg, serviceType) {
  const baseCharge = 50 + 20 * weightKg;
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  return Math.round(baseCharge * multiplier);
}

function generateTrackingId() {
  const timestampPart = Date.now().toString().slice(-7);
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `SP${timestampPart}${randomPart}`;
}

async function createParcel(req, res, next) {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.validatedParcel;

    const hub = await Hub.findById(originHubId).lean();
    if (!hub) {
      return res.status(400).json({
        success: false,
        message: 'Origin hub not found',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: `Origin hub "${hub.name}" is currently non-operational`,
      });
    }

    const charge = computeParcelCharge(weightKg, serviceType);
    const customer = await Customer.findById(req.user.id).select('email').lean();

    const parcel = await Parcel.create({
      trackingId: generateTrackingId(),
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity,
      weightKg,
      serviceType,
      charge,
      status: 'booked',
    });

    // Fire-and-forget async notification event without awaiting listener completion
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer ? customer.email : 'customer',
    });

    await parcel.populate('originHubId', 'name city');

    return res.status(201).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyParcels(req, res, next) {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .lean();

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllParcels(req, res, next) {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email')
      .lean();

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelParcel(req, res, next) {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel parcels you booked',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Only booked parcels can be cancelled (current status: "${parcel.status}")`,
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateParcelStatus(req, res, next) {
  try {
    const { status: nextStatus } = req.body || {};

    if (typeof nextStatus !== 'string' || !STATUS_FLOW.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid target status. Valid progression is: ${STATUS_FLOW.join(' -> ')}`,
      });
    }

    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    const currentIndex = STATUS_FLOW.indexOf(parcel.status);
    const targetIndex = STATUS_FLOW.indexOf(nextStatus);

    if (currentIndex === -1 || targetIndex !== currentIndex + 1) {
      return res.status(400).json({
        success: false,
        message: `Cannot move parcel from "${parcel.status}" to "${nextStatus}". Forward single-step transitions only.`,
      });
    }

    parcel.status = nextStatus;
    await parcel.save();
    await parcel.populate('originHubId', 'name city');
    await parcel.populate('customerId', 'name email');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createParcel,
  getMyParcels,
  getAllParcels,
  cancelParcel,
  updateParcelStatus,
};
