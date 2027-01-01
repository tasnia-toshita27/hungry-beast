const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Invalid authorization token.' });
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await userRepository.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        message: `Your account has been suspended by the administrator.${
          user.blockedReason ? ` Reason: ${user.blockedReason}` : ''
        }`,
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Session expired or invalid token.' });
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${roles.join(' or ')}.`,
      });
    }
    next();
  };
}

module.exports = { protect, allowRoles };
