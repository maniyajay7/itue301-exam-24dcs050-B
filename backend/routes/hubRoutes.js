const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const { getAllHubs, toggleHubStatus } = require('../controllers/hubController');

const router = express.Router();

router.get('/', getAllHubs);
router.patch('/:id', authGuard, authorize('agent'), toggleHubStatus);

module.exports = router;
