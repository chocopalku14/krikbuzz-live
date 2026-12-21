const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// unknown API routes return 404
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// serve the built React app
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));