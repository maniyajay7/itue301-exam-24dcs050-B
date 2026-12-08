const jwt = require('jsonwebtoken');

function authGuard(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token is missing',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token is missing',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || typeof decoded.id !== 'string' || typeof decoded.role !== 'string') {
      return res.status(401).json({ success: false, message: 'Invalid authentication token' });
    }
    req.user = { id: decoded.id, role: decoded.role };
    return next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please log in again'
        : 'Invalid authentication token';
    return res.status(401).json({ success: false, message });
  }
}

module.exports = authGuard;
