// const express = require('express');
// const WebSocket = require('ws');
// const path = require('path');

// const app = express();
// app.use(express.json());

// // Explicitly serve bridge.html at the root
// app.get('/', (req, res) => {
//   res.sendFile(path.join(__dirname, 'bridge.html'));
// });

// const wss = new WebSocket.Server({ port: 3001 });
// let bridgeClient = null;

// wss.on('connection', (ws) => {
//   bridgeClient = ws;
//   console.log('Bridge page connected via WebSocket');
// });

// app.post('/prompt', (req, res) => {
//   const { text } = req.body;
//   if (bridgeClient) {
//     bridgeClient.send(JSON.stringify({ action: 'prompt', text }));
//     res.json({ success: true });
//   } else {
//     res.json({ success: false, error: 'Bridge page not open in Chrome' });
//   }
// });

// app.listen(3000, () => {
//   console.log('Bridge server running at http://localhost:3000');
// });
const express = require('express');
const WebSocket = require('ws');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
app.use(express.json());

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'bridge.html'));
});

const wss = new WebSocket.Server({ port: 3001 });
let bridgeClient = null;

// Telegram bot for responses
const bot = new TelegramBot('8705268011:AAEQ9HBEg1rnsXPZxHMIvl6E__5n5k7ox2g', { polling: false });
const CHAT_ID = 2122627451;

wss.on('connection', (ws) => {
  bridgeClient = ws;
  console.log('Bridge connected');
  
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      
      // Response from interceptor → send to Telegram
      if (msg.action === 'dex_response') {
        console.log('Dex response:', msg.text.slice(0, 100));
        bot.sendMessage(CHAT_ID, `🤖 **Dex Response:**\n\n${msg.text}`);
      }
    } catch (e) {
      console.error('WS error:', e);
    }
  });
});

app.post('/prompt', (req, res) => {
  const { text } = req.body;
  if (bridgeClient) {
    bridgeClient.send(JSON.stringify({ action: 'prompt', text }));
    res.json({ success: true });
  } else {
    res.json({ success: false, error: 'Bridge not connected' });
  }
});

app.listen(3000, () => console.log('Bridge on localhost:3000'));
