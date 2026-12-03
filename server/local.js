import express from 'express';
import { fileURLToPath } from 'node:url';
import app from './app.js';

app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))));
app.get('/login', (req, res) => res.sendFile(fileURLToPath(new URL('../dist/index.html', import.meta.url))));
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Project Tracker listening on http://localhost:${port}`));
