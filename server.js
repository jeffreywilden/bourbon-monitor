#!/usr/bin/env node
'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

const STATUS_FILE = path.join(__dirname, 'status.json');
const PORT = 4242;

const app = express();

// Keep track of all connected SSE clients
const clients = new Set();

// ─── SERVE DASHBOARD ─────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ─── CURRENT STATUS (REST) ───────────────────────────────────────────────────

app.get('/status', (req, res) => {
  if (!fs.existsSync(STATUS_FILE)) {
    return res.json({ available: false, message: 'No checks run yet', lastChecked: null, productName: '', productUrl: '' });
  }
  try {
    const status = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    res.json(status);
  } catch {
    res.status(500).json({ error: 'Could not read status file' });
  }
});

// ─── LIVE UPDATES (SSE) ──────────────────────────────────────────────────────

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send current status immediately on connect
  if (fs.existsSync(STATUS_FILE)) {
    try {
      const status = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
      res.write(`data: ${JSON.stringify(status)}\n\n`);
    } catch {}
  }

  clients.add(res);
  req.on('close', () => clients.delete(res));
});

// ─── WATCH STATUS FILE AND PUSH UPDATES ──────────────────────────────────────

fs.watchFile(STATUS_FILE, { interval: 2000 }, () => {
  if (!fs.existsSync(STATUS_FILE)) return;
  try {
    const status = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    for (const client of clients) {
      client.write(`data: ${JSON.stringify(status)}\n\n`);
    }
  } catch {}
});

// ─── START ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`🥃 Bourbon Monitor dashboard → http://localhost:${PORT}`);
});
