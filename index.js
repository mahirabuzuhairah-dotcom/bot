const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const Groq = require('groq-sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.get('/', (req,res)=>res.send('Mahir Bot is Live!'));
app.listen(process.env.PORT || 3000, ()=>console.log('Ping server on'));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const PHONE = process.env.PHONE_NUMBER;

async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({
    logger: pino({level:'silent'}),
    auth: state,
    printQRInTerminal: false,
    browser: ['Mahir Bot','Chrome','1.0']
  });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (u)=>{
    const { connection, lastDisconnect } = u;
    if(connection === 'open') console.log('✅ CONNECTED TO WHATSAPP!');
    if(connection === 'close'){
      console.log('Connection closed, restarting in 5s...');
      setTimeout(()=>start(), 5000);
    }
  });

  if(!sock.authState.creds.registered && PHONE){
    let tries = 0;
    // 24 tries x 25 sec = 10 minutes
    const ask = async ()=>{
      if(sock.authState.creds.registered) return;
      if(tries >= 24){
        console.log('10 minutes over, restart deploy to get new codes');
        return;
      }
      tries++;
      try{
        const code = await sock.requestPairingCode(PHONE);
        console.log('====================================');
        console.log(`YOUR PAIRING CODE [${tries}/24 - 10 MIN MODE]: ` + code);
        console.log('Type it NOW - you have 20 sec for this code');
        console.log('New code coming in 25 sec...');
        console.log('====================================');
      }catch(e){ console.log('Pairing retry...', e.message); }
      setTimeout(ask, 25000);
    };
    setTimeout(ask, 3000);
  }

  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0];
    if(!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    if(!text) return;
    const from = m.key.remoteJid;
    if(text.toLowerCase() === '.ping') return sock.sendMessage(from, {text: 'Pong! Mahir Bot is alive 🔥'});
    try{
      const chat = await groq.chat.completions.create({
        messages: [{role:'user', content: text}],
        model: 'llama-3.3-70b-versatile'
      });
      await sock.sendMessage(from, {text: chat.choices[0].message.content});
    }catch(e){
      await sock.sendMessage(from, {text: 'Error: ' + e.message});
    }
  });
}
start();