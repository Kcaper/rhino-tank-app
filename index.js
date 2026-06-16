const express = require('express');
const path = require('path');
const { SECTIONS, RING_FIELDS, getDefaults, parseFormBody } = require('./src/inputs');
const { compute } = require('./src/calc/engine');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src/views'));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.json());
app.use('/static', express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.render('form', {
    sections: SECTIONS,
    ringFields: RING_FIELDS,
    values: getDefaults(),
    results: null,
    errors: null,
  });
});

app.post('/calculate', (req, res) => {
  let inputs;
  let results;
  let errors = null;
  try {
    inputs = parseFormBody(req.body);
    results = compute(inputs);
  } catch (e) {
    console.error(e);
    errors = [e.message || 'Calculation failed'];
    inputs = getDefaults();
  }
  res.render('form', {
    sections: SECTIONS,
    ringFields: RING_FIELDS,
    values: inputs,
    results,
    errors,
  });
});

app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Rhino Tank App running on port ${PORT}`);
});
