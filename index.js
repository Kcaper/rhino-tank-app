const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', app: 'Rhino Tank App' });
});

app.listen(PORT, () => {
  console.log(`Rhino Tank App running on port ${PORT}`);
});
