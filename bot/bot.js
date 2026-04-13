const TelegramBot = require('node-telegram-bot-api');
const fetch = require('node-fetch');

const bot = new TelegramBot('8705268011:AAEQ9HBEg1rnsXPZxHMIvl6E__5n5k7ox2g', { polling: true });
const YOUR_TELEGRAM_ID = 2122627451; // your user ID for security

bot.on('message', async (msg) => {
  if (msg.chat.id !== YOUR_TELEGRAM_ID) return; // only you can use it
  
  const text = msg.text;
  try {
    await fetch('http://localhost:3000/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    bot.sendMessage(msg.chat.id, `Sent to Dex: "${text}"`);
  } catch (e) {
    bot.sendMessage(msg.chat.id, 'Error: Bridge not running');
  }
});