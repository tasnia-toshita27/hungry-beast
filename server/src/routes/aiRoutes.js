const express = require('express');
const aiController = require('../controllers/aiController');

const router = express.Router();

router.get('/suggestions', aiController.getSuggestions);
router.post('/chat', aiController.chat);

module.exports = router;
