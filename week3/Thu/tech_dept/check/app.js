const express = require('express');
const UserController = require('./src/user-controller');
const LegacyUtils = require('./src/legacy-utils');
const ComplexProcessor = require('./src/complex-processor');
const LargeService = require('./src/large-service');

const app = express();
app.use(express.json());

const userController = new UserController();
const legacyUtils = new LegacyUtils();
const complexProcessor = new ComplexProcessor();
const largeService = new LargeService();

// Initialize services
largeService.initialize({ debug: true });

// Routes with business logic mixed in (anti-pattern)
app.post('/users', (req, res) => {
  try {
    const user = userController.createUser(req, res);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/users', (req, res) => {
  userController.getUsers(req, res);
});

app.get('/users/:id', (req, res) => {
  userController.getUserById(req, res);
});

// TODO: Add proper authentication middleware
app.delete('/users/:id', (req, res) => {
  userController.deleteUser(req, res);
});

// Demo endpoints for tech debt examples
app.post('/process', (req, res) => {
  const result = complexProcessor.processComplexData(req.body.data, req.body.options);
  res.json(result);
});

// FIXME: This endpoint uses deprecated crypto
app.post('/hash', (req, res) => {
  const hash = legacyUtils.hashPassword(req.body.password);
  res.json({ hash });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});