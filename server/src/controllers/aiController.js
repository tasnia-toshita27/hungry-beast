const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const aiAssistantService = require('../services/aiAssistantService');

async function resolveOptionalUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    return await userRepository.findById(decoded.sub);
  } catch {
    return null;
  }
}

async function getSuggestions(req, res, next) {
  try {
    const user = await resolveOptionalUser(req);
    const role = user?.role || 'customer';
    return res.json({
      role,
      suggestions: aiAssistantService.getSuggestionsForRole(role),
    });
  } catch (error) {
    return next(error);
  }
}

async function chat(req, res, next) {
  try {
    const user = await resolveOptionalUser(req);
    const { message } = req.body || {};
    const result = await aiAssistantService.askAssistant({ user, message });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getSuggestions, chat };
