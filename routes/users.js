const express = require('express');
const router = express.Router();
const UserService = require('../services/userService');
const service = new UserService();

router.get('/users', (req, res) => res.json(service.findAll()));
router.get('/users/search', (req, res) => res.json(service.search(req.query.q || '')));
router.get('/users/:id', (req, res) => res.json(service.findById(Number(req.params.id))));
router.post('/users', (req, res) => res.json(service.create(req.body)));

module.exports = router;
