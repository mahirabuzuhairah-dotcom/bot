const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const Groq = require('groq-sdk');

const app = express();
app.get('/', (req,res)=>res.send('Mahir Bot is Live!'));
app.listen(process.env.PORT || 3000, ()=>console.log('Ping server on'));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const PHONE = process.env.PHONE_NUMBER;
let alreadyAsked = false;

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
    if(connection === 'open'){
      console.log('✅ CONNECTED TO WHATSAPP!');
      alreadyAsked = false;
    }
    if(connection === 'close'){
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log('Connection closed, code:', code, 'restarting in 8s...');
      alreadyAsked = false;
      // Don't restart if logged out, only if pairing failed
      setTimeout(()=>start(), 8000);
    }
  });

  // Ask ONCE per connection - this is the fix
  if(!sock.authState.creds.registered && PHONE && !alreadyAsked){
    alreadyAsked = true;
    setTimeout(async ()=>{
      try{
        const code = await sock.requestPairingCode(PHONE);
        console.log('====================================');
        console.log('YOUR PAIRING CODE IS: ' + code);
        console.log('You have ~30 sec - type it NOW');
        console.log('WhatsApp > Linked Devices > Link with phone number');
        console.log('====================================');
      }catch(e){ 
        console.log('Pairing failed, will retry on restart:', e.message);
        alreadyAsked = false;
      }
    }, 4000);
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
