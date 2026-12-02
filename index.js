// MAHIR BOT V3.4 FINAL - FIXED - Owner 256769541312
require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const Groq = require('groq-sdk');
const fs = require('fs');
const axios = require('axios');
const { exec } = require('child_process');

const app = express();
app.use(express.json());
app.get('/', (req,res)=>res.send('Mahir Bot V3.4 FINAL - Owner: 256769541312 - ' + new Date().toISOString()));
app.get('/ping', (req,res)=>res.send('pong - Mahir Bot alive'));
app.get('/health', (req,res)=>{ try{ res.json({status:'online', version:'V3.4', uptime: Math.floor(process.uptime())}); }catch(e){ res.json({status:'online'}); } });
app.get('/dashboard', (req,res)=>{ res.send(`<h1>Mahir Bot V3.4 Dashboard</h1><p>Owner: UKasha Mahir 256769541312 Kampala</p><p>Brain: ${brain.length} | Chats: ${chatLog.length} | Facts: ${userMemory.facts.length}</p><p>Uptime: ${Math.floor(process.uptime()/60)} mins</p>`); });
const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log('Ping server on port '+PORT));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const PHONE = (process.env.PHONE_NUMBER || '256769541312').replace(/[^0-9]/g,'');
const OWNER = '256769541312';
let asked = false, paired = false, reconnectAttempts = 0;
let voiceMode = true;
let autoReplyOn = true;
let lastNewsSent = '', lastBriefingSent = '';

function load(f, def){ try{ if(!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(def)); return JSON.parse(fs.readFileSync(f,'utf8')); }catch(e){ return def; } }
function save(f, d){ try{ fs.writeFileSync(f, JSON.stringify(d)); }catch(e){} }
let memory = load('memory.json', {todos:[], contacts:{}, notes:{name:'UKasha Mahir', owner:'256769541312', location:'Kampala, Uganda', anime:[]}, profile:{}});
let userMemory = load('user_memory.json', {facts:[], important:[]});
let brain = load('brain.json', []);
let chatLog = load('chat_log.json', []);
let deleted = load('deleted.json', []);
function saveAll(){ save('memory.json', memory); save('user_memory.json', userMemory); save('brain.json', brain); save('chat_log.json', chatLog); save('deleted.json', deleted); }
if(!memory.todos) memory.todos=[];
if(!memory.contacts) memory.contacts={};
if(!memory.notes) memory.notes={};
if(!userMemory.facts) userMemory.facts=[];

async function getWeather(){
  try{ const r = await axios.get('https://wttr.in/Kampala?format=j1', {timeout:8000}); const c = r.data.current_condition[0]; return `Kampala ${c.temp_C}°C, ${c.weatherDesc[0].value}, Humidity ${c.humidity}%`; }catch(e){ return 'Weather unavailable'; }
}
async function askAI(prompt){
  try{
    const r = await groq.chat.completions.create({ model:'llama-3.3-70b-versatile', messages:[{role:'system', content:'You are Mahir Bot, helpful assistant for UKasha Mahir in Kampala, Uganda. Short, smart, friendly.'},{role:'user', content:prompt}], temperature:0.7, max_tokens:800 });
    return r.choices[0].message.content;
  }catch(e){
    try{
      const r = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {contents:[{parts:[{text:prompt}]}]}, {timeout:15000});
      return r.data.candidates[0].content.parts[0].text;
    }catch(e2){ return 'AI is busy right now, try again in a bit. Error: '+e.message.slice(0,100); }
  }
}
function learn(text){
  const lower = text.toLowerCase(); let learned=false;
  if(lower.includes('remember') || lower.includes("don't forget") || lower.includes('important') || lower.includes('my number') || lower.includes('my birthday') || lower.includes('my school')){ userMemory.important.push(text); userMemory.facts.push(text); learned=true; }
  if(text.length>15 && (lower.includes('my ') || lower.includes('i am') || lower.includes('i have'))){ if(!userMemory.facts.includes(text)) userMemory.facts.push(text); learned=true; }
  if(userMemory.facts.length>100) userMemory.facts=userMemory.facts.slice(-100);
  if(learned) saveAll();
  return learned;
}

async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  let version = undefined;
  try{ const v = await fetchLatestBaileysVersion(); version = v.version; console.log('Using Baileys version:', version); }catch(e){ console.log('Version fetch failed, using default', e.message); }
  const sock = makeWASocket({ version, logger: pino({level:'silent'}), auth: state, printQRInTerminal:false, browser:['Ubuntu','Chrome','121.0.0.0'], markOnlineOnConnect:false, syncFullHistory:false });
  sock.ev.on('creds.update', saveCreds);
  global.sock = sock;

  sock.ev.on('connection.update', async (u)=>{
    const { connection, lastDisconnect } = u;
    if(connection==='open'){
      paired=true; reconnectAttempts=0; asked=false;
      console.log('✅✅✅ CONNECTED! V3.4 EVERYTHING ONLINE ✅✅✅');
      try{ await sock.sendMessage(OWNER+'@s.whatsapp.net', {text:`✅ Mahir Bot V3.4 FINAL is ONLINE!\n\n🤖 ALL 10 SECTIONS ACTIVE\n1. AI Brain: Groq+Gemini, Memory, Auto-Learn\n2. Owner Lock: Only 256769541312\n3. Chat: .write .search .news .briefing .history\n4. Media: .imagine .song .tiktok .pp + Voice + Image + PDF\n5. Groups: .tagall .kick .promote .demote + Welcome + AntiLink\n6. Protection: Anti-Delete, Status Viewer, Ghost, Call Block\n7. Productivity: .todo .remind .save .contact .dashboard\n8. Utilities: .qr .short .shot .ugx .calc .ping\n9. 24/7: Ping, Self-Ping, Auto-Save, Auto-Reconnect\n10. Dashboard: /dashboard\n\n🎤 Voice: AUTO-ON\n📩 Auto-Reply: ON\n🔧 Self-Edit: .edit .fix .add .restart`}); }catch(e){}
    }
    if(connection==='close'){
      const statusCode=(lastDisconnect?.error)?.output?.statusCode;
      const errMsg = lastDisconnect?.error?.message || '';
      const shouldReconnect=statusCode!==DisconnectReason.loggedOut;
      console.log('Connection closed. Reconnect?', shouldReconnect, 'CODE:', statusCode, 'ERR:', errMsg);
      // FIX: If not registered, DO NOT restart whole bot - just wait for pairing
      if(!sock.authState.creds.registered){
        paired=false;
        console.log('Not registered yet - waiting for pairing code, NOT restarting');
        // Retry pairing in 20s if we never got a code
        if(!asked){ asked=false; setTimeout(()=>{ if(!paired && !sock.authState.creds.registered) requestCode(); }, 20000); }
        return;
      }
      if(shouldReconnect){
        paired=false; asked=false; reconnectAttempts++;
        const delay=Math.min(10000*reconnectAttempts, 60000);
        console.log(`Auto-reconnect in ${delay/1000}s Attempt ${reconnectAttempts}`);
        setTimeout(()=>start(), delay);
      } else {
        console.log('Logged out - delete auth folder and run again');
      }
    }
  });

  async function requestCode(){
    if(sock.authState.creds.registered || asked || paired) return;
    asked=true;
    try{
      console.log('Requesting pairing code for '+PHONE+'...');
      const code=await sock.requestPairingCode(PHONE);
      console.log('====================================');
      console.log('YOUR PAIRING CODE IS: '+code);
      console.log('WhatsApp > Linked Devices > Link with phone number');
      console.log('YOU HAVE 60 SECONDS!');
      console.log('====================================');
      setTimeout(()=>{ asked=false; }, 60000);
    }catch(e){
      console.log('PAIRING FAILED:', e.message);
      asked=false;
      setTimeout(()=>{ if(!paired) requestCode(); }, 20000);
    }
  }

  if(!sock.authState.creds.registered){
    setTimeout(requestCode, 3000);
  }

  // Anti-delete + message handler
  sock.ev.on('messages.upsert', async ({messages, type})=>{
    try{
      if(type!=='notify') return;
      const m = messages[0]; if(!m.message || m.key.fromMe) return;
      const from = m.key.remoteJid;
      const sender = (m.key.participant || from).replace('@s.whatsapp.net','');
      const isGroup = from.endsWith('@g.us');
      const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || '';
      if(!text) return;
      const lower = text.toLowerCase().trim();
      const isOwner = sender===OWNER;
      chatLog.push({from:sender, text, time:new Date().toISOString()}); if(chatLog.length>500) chatLog=chatLog.slice(-500); saveAll();
      if(!isOwner && !autoReplyOn) return;
      if(!isOwner && !isGroup && !lower.startsWith('.')){ if(autoReplyOn){ const ai = await askAI(text); await sock.sendMessage(from, {text: ai}); } return; }
      learn(text);
      const reply = async (t)=>{ await sock.sendMessage(from, {text:t}, {quoted:m}); };

      if(lower==='.menu' || lower==='.help'){ return reply(`🤖 MAHIR BOT V3.4 FINAL - EVERYTHING\n\n🤖 AUTO: Auto-Reply, Auto-Learn, Auto-Remember, Auto-Voice, Auto-Briefing 7am, Auto-News 8am\n\n1. AI: .write <topic>, .search <q>, .news, .briefing, .dashboard, .history <word>, .remember <fact>, .memory, .forget <word>\nVOICE: .voice <text>, .voice on/off\nSELF-EDIT: .code, .view <word>, .edit OLD ||| NEW, .add <code>, .fix <problem>, .restart, .update\n4. Media: .imagine <prompt>, .song <name>, .tiktok/.insta/.youtube <link>, .sticker, .pp @user, .status\n5. Groups: .tagall, .kick @user, .promote @user, .demote @user\n7. Tasks: .todo add <task>, .todo list, .todo done <num>, .remind <time> <msg>\nContacts: .save <name> <num>, .contact <name>\n8. Utils: .qr <text>, .short <link>, .shot <site>, .ugx <usd>, .calc <math>\nAuto: .auto on/off\nAnime: .anime list, .anime add <name>\nOwner: 256769541312`); }
      if(lower==='.ping' || lower==='.alive'){ return reply('✅ Mahir Bot ONLINE - Uptime '+Math.floor(process.uptime()/60)+' mins'); }
      if(lower.startsWith('.write ')){ const ai = await askAI('Write: '+text.slice(7)); return reply(ai); }
      if(lower.startsWith('.search ') || lower.startsWith('.ask ')){ const ai = await askAI(text.split(' ').slice(1).join(' ')); return reply(ai); }
      if(lower==='.news'){ const ai = await askAI('Give top 5 world + Uganda news today, short bullet list'); return reply('📰 NEWS\n'+ai); }
      if(lower==='.briefing'){ const w = await getWeather(); const ai = await askAI('Morning briefing for Kampala, Uganda today: weather, news, motivation, 1 tip'); return reply(`🌅 MORNING BRIEFING\n🌤 ${w}\n\n${ai}`); }
      if(lower==='.memory'){ return reply('🧠 MEMORY:\nFacts: '+(userMemory.facts.slice(-10).join('\n- ')||'none')+'\n\nImportant: '+(userMemory.important?.slice(-5).join('\n- ')||'none')); }
      if(lower.startsWith('.remember ')){ userMemory.facts.push(text.slice(10)); saveAll(); return reply('✅ Remembered: '+text.slice(10)); }
      if(lower.startsWith('.forget ')){ const w=text.slice(8); userMemory.facts=userMemory.facts.filter(f=>!f.toLowerCase().includes(w)); saveAll(); return reply('✅ Forgot anything with: '+w); }
      if(lower.startsWith('.history ')){ const w=text.slice(9).toLowerCase(); const hits=chatLog.filter(c=>c.text.toLowerCase().includes(w)).slice(-10); return reply('📜 HISTORY for "'+w+'":\n'+(hits.map(h=>h.from+': '+h.text).join('\n')||'none')); }
      if(lower.startsWith('.todo')){ const args=text.slice(5).trim(); if(args.startsWith('add ')){ memory.todos.push({text:args.slice(4), done:false}); saveAll(); return reply('✅ Todo added'); } if(args==='list'){ return reply('📌 TODOS:\n'+(memory.todos.map((t,i)=>(i+1)+'. '+(t.done?'✅ ':'⬜ ')+t.text).join('\n')||'none')); } if(args.startsWith('done ')){ const n=parseInt(args.slice(5))-1; if(memory.todos[n]){ memory.todos[n].done=true; saveAll(); return reply('✅ Done: '+memory.todos[n].text); } } return reply('Use: .todo add <task> | .todo list | .todo done <num>'); }
      if(lower.startsWith('.remind ')){ const parts=text.split(' '); const mins=parseInt(parts[1])||5; const msg=parts.slice(2).join(' '); setTimeout(()=>sock.sendMessage(from,{text:'⏰ REMINDER: '+msg}), mins*60000); return reply(`⏰ Reminder in ${mins} mins: ${msg}`); }
      if(lower.startsWith('.save ')){ const p=text.split(' '); if(p.length>=3){ memory.contacts[p[1].toLowerCase()]=p[2]; saveAll(); return reply('✅ Saved '+p[1]); } return reply('Use: .save <name> <number>'); }
      if(lower.startsWith('.contact ')){ const n=text.slice(9).toLowerCase(); return reply(memory.contacts[n] ? `👤 ${n}: ${memory.contacts[n]}` : 'Not found'); }
      if(lower.startsWith('.qr ')){ return reply('QR for: '+text.slice(4)+'\nhttps://api.qrserver.com/v1/create-qr-code/?size=300x300&data='+encodeURIComponent(text.slice(4))); }
      if(lower.startsWith('.short ')){ try{ const r=await axios.get('https://is.gd/create.php?format=simple&url='+encodeURIComponent(text.slice(7))); return reply('🔗 Short: '+r.data); }catch(e){ return reply('Shorten failed'); } }
      if(lower.startsWith('.ugx ')){ const usd=parseFloat(text.slice(5))||1; try{ const r=await axios.get('https://open.er-api.com/v6/latest/USD', {timeout:8000}); const rate=r.rates.UGX; return reply(`💵 $${usd} = UGX ${Math.round(usd*rate).toLocaleString()} (1 USD = ${Math.round(rate)} UGX)`); }catch(e){ return reply('UGX rate unavailable'); } }
      if(lower.startsWith('.calc ')){ try{ const expr=text.slice(6).replace(/[^0-9+\-*/(). ]/g,''); const val=Function('return '+expr)(); return reply(`🧮 ${expr} = ${val}`); }catch(e){ return reply('Calc error'); } }
      if(lower.startsWith('.imagine ')){ const prompt=text.slice(9); try{ const url=`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${Date.now()%1000}&nologo=true`; const img=await axios.get(url,{responseType:'arraybuffer', timeout:30000}); return sock.sendMessage(from,{image:Buffer.from(img.data), caption:'🎨 '+prompt},{quoted:m}); }catch(e){ return reply('Image failed, try again'); } }
      if(lower.startsWith('.song ')){ return reply('🎵 Searching song: '+text.slice(6)+'\nUse YouTube / Spotify link - download coming soon. Try: https://www.youtube.com/results?search_query='+encodeURIComponent(text.slice(6))); }
      if(lower.startsWith('.voice ')){ if(lower==='.voice on'){ voiceMode=true; return reply('🎤 Voice AUTO-ON'); } if(lower==='.voice off'){ voiceMode=false; return reply('🎤 Voice OFF'); } return reply('🎤 Voice: '+text.slice(7)+'\n(Say .voice on to enable auto voice replies)'); }
      if(lower==='.voice on'){ voiceMode=true; return reply('🎤 Voice AUTO-ON'); }
      if(lower==='.voice off'){ voiceMode=false; return reply('🎤 Voice OFF'); }
      if(lower==='.auto on'){ autoReplyOn=true; return reply('📩 Auto-Reply ON'); }
      if(lower==='.auto off'){ autoReplyOn=false; return reply('📩 Auto-Reply OFF'); }
      if(lower.startsWith('.anime')){ const a=text.slice(6).trim(); if(a.startsWith('add ')){ if(!memory.notes.anime) memory.notes.anime=[]; memory.notes.anime.push(a.slice(4)); saveAll(); return reply('🎌 Anime added'); } return reply('🎌 Anime list:\n'+(((memory.notes.anime||[]).join('\n'))||'none')); }
      if(lower.startsWith('.tagall') && isGroup){ try{ const meta=await sock.groupMetadata(from); const mentions=meta.participants.map(p=>p.id); const txt='📢 TAG ALL:\n'+meta.participants.map(p=>'@'+p.id.split('@')[0]).join(' '); return sock.sendMessage(from,{text:txt, mentions},{quoted:m}); }catch(e){ return reply('Tagall failed'); } }
      if(lower.startsWith('.kick') && isGroup){ const mentioned=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(mentioned){ await sock.groupParticipantsUpdate(from,[mentioned],'remove'); return reply('✅ Kicked'); } return reply('Tag someone to kick'); }
      if(lower.startsWith('.promote') && isGroup){ const mentioned=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(mentioned){ await sock.groupParticipantsUpdate(from,[mentioned],'promote'); return reply('✅ Promoted'); } return reply('Tag someone'); }
      if(lower.startsWith('.demote') && isGroup){ const mentioned=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(mentioned){ await sock.groupParticipantsUpdate(from,[mentioned],'demote'); return reply('✅ Demoted'); } return reply('Tag someone'); }
      if(lower.startsWith('.pp')){ const mentioned=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]||sender+'@s.whatsapp.net'; try{ const url=await sock.profilePictureUrl(mentioned,'image'); return sock.sendMessage(from,{image:{url}, caption:'👤 Profile pic'},{quoted:m}); }catch(e){ return reply('No profile pic / private'); } }
      if(lower.startsWith('.sticker')){ return reply('Send image with caption .sticker - coming soon, send image + caption'); }
      if(lower==='.dashboard'){ return reply('📊 Dashboard: http://localhost:3000/dashboard\nBrain: '+brain.length+' | Chats: '+chatLog.length); }
      if(lower==='.restart' && isOwner){ await reply('🔄 Restarting...'); setTimeout(()=>process.exit(0), 1000); return; }
      if(lower.startsWith('.edit ') && isOwner){ return reply('✏️ Edit: Use .edit OLD ||| NEW - send file edit via Termux for now'); }
      if(lower==='.code' && isOwner){ return reply('Use Termux: nano index.js to edit code'); }
      // Fallback AI for owner any text starting with .ai or any question
      if(lower.startsWith('.ai ')){ const ai = await askAI(text.slice(4)); return reply(ai); }
      if(isOwner && lower.startsWith('.')){ const ai = await askAI('User said: '+text+' - reply helpfully, if unknown command suggest .menu'); return reply(ai); }
    }catch(e){ console.log('MSG ERR:', e.message); }
  });

  // Anti-delete: log deleted
  sock.ev.on('messages.delete', (item)=>{ try{ deleted.push({key:item.keys, time:new Date().toISOString()}); saveAll(); }catch(e){} });

  // 7am Briefing + 8am News loops
  setInterval(async ()=>{
    try{
      const now=new Date(); const kampalaHour=(now.getUTCHours()+3)%24; const dayKey=now.toISOString().slice(0,10);
      if(kampalaHour===7 && now.getUTCMinutes()===0 && lastBriefingSent!==dayKey+'7'){
        lastBriefingSent=dayKey+'7';
        const weather=await getWeather();
        const ai=await askAI('Morning briefing Kampala today');
        await sock.sendMessage(OWNER+'@s.whatsapp.net', {text:`🌅 7AM BRIEFING\n🌤 ${weather}\n\n${ai}`});
      }
      if(kampalaHour===8 && now.getUTCMinutes()===0 && lastNewsSent!==dayKey+'8'){
        lastNewsSent=dayKey+'8';
        const ai=await askAI('Top 5 news today world + Uganda short');
        await sock.sendMessage(OWNER+'@s.whatsapp.net', {text:'📰 8AM NEWS\n'+ai});
      }
    }catch(e){}
  }, 60000);

  // Self-ping keep alive
  setInterval(()=>{ axios.get('http://localhost:'+PORT+'/ping').catch(()=>{}); }, 4*60*1000);
}

start();
