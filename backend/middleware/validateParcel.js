const mongoose = require('mongoose');

const ALLOWED_SERVICE_TYPES = ['standard', 'express'];

function validateParcel(req, res, next) {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body || {};

  if (!originHubId || !mongoose.Types.ObjectId.isValid(originHubId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid originHubId is required',
    });
  }

  if (typeof destinationCity !== 'string' || !destinationCity.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Destination city must be a non-empty string',
    });
  }

  if (weightKg === undefined || weightKg === null || weightKg === '') {
    return res.status(400).json({
      success: false,
      message: 'weightKg is required',
    });
  }

  const numericWeight = Number(weightKg);
  if (!Number.isFinite(numericWeight) || numericWeight < 0.1 || numericWeight > 30) {
    return res.status(400).json({
      success: false,
      message: 'weightKg must be a valid number between 0.1 and 30 kg',
    });
  }

  const normalizedService = serviceType === undefined ? 'standard' : String(serviceType).trim();
  if (!ALLOWED_SERVICE_TYPES.includes(normalizedService)) {
    return res.status(400).json({
      success: false,
      message: 'serviceType must be either "standard" or "express"',
    });
  }

  req.validatedParcel = {
    originHubId: String(originHubId).trim(),
    destinationCity: destinationCity.trim(),
    weightKg: numericWeight,
    serviceType: normalizedService,
  };

  return next();
}

module.exports = validateParcel;
