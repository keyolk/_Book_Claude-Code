const express = require('express');
const app = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', service: 'order-service' });
});

app.listen(PORT, () => {
  console.log(`order service running on port ${PORT}`);
});
