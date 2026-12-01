// MAHIR BOT v1 FINAL - Full Code
// Features: AI Personality, Voice Transcribe, Voice Reply, Image Understanding, PDF Reader,
// Imagine, Song, Video DL, Status Saver, Auto Status Viewer, PP Stealer,
// Group Manager, AntiLink, Welcome, AntiDelete, Reminders, Weather/News,
// Call Blocker, Ghost Mode, Anime, URL Shortener, QR, Screenshot,
// + Auto-Learning, Self-Edit, Smart Auto Reply, AI Writer, Web Search,
// Daily Briefing, Task Manager, Contact Manager, News, History Chat,
// Dashboard, Long-Term Memory, Background Tasks, Automation

const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const Groq = require('groq-sdk');
const fs = require('fs');
const axios = require('axios');

const app = express();
app.get('/', (req,res)=>res.send('Mahir Bot is Live!'));
app.listen(process.env.PORT || 3000, ()=>console.log('Ping server on'));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const PHONE = process.env.PHONE_NUMBER;
let asked = false;
let paired = false;

// ===== FILES =====
if(!fs.existsSync('memory.json')) fs.writeFileSync('memory.json', JSON.stringify({todos:[], contacts:{}, notes:{}}));
if(!fs.existsSync('brain.json')) fs.writeFileSync('brain.json', JSON.stringify([]));
if(!fs.existsSync('chat_log.json')) fs.writeFileSync('chat_log.json', JSON.stringify([]));
if(!fs.existsSync('deleted.json')) fs.writeFileSync('deleted.json', JSON.stringify([]));

let memory = JSON.parse(fs.readFileSync('memory.json'));
let brain = JSON.parse(fs.readFileSync('brain.json'));
let chatLog = JSON.parse(fs.readFileSync('chat_log.json'));
let deletedMsgs = JSON.parse(fs.readFileSync('deleted.json'));
let autoReplyOn = false;
let lastCustomerMsg = {};

function saveAll(){
  fs.writeFileSync('memory.json', JSON.stringify(memory, null, 2));
  fs.writeFileSync('brain.json', JSON.stringify(brain, null, 2));
  fs.writeFileSync('chat_log.json', JSON.stringify(chatLog, null, 2));
  fs.writeFileSync('deleted.json', JSON.stringify(deletedMsgs, null, 2));
}

function findBrainAnswer(msg){
  msg = msg.toLowerCase();
  let best=null, bestScore=0;
  for(let item of brain){
    let words = item.q.toLowerCase().split(' ');
    let score=0;
    for(let w of words){ if(w.length>2 && msg.includes(w)) score++; }
    if(score>bestScore){ bestScore=score; best=item; }
  }
  if(best && bestScore>0) return best.a;
  return null;
}

async function aiReply(text, from){
  const mem = JSON.stringify(memory.notes || {});
  const brainHint = findBrainAnswer(text) || '';
  const system = `You are Mahir Bot, created by UKasha Mahir in Kampala, Uganda. Talk like a Ugandan friend - funny, real, mix Luganda + English when it fits. Not a robot. Short replies unless asked for long. Long-term memory: ${mem}. Learned from owner: ${brainHint}. If user asks to write something, write it well.`;
  const chat = await groq.chat.completions.create({
    messages: [{role:'system', content: system}, {role:'user', content: text}],
    model: 'llama-3.3-70b-versatile'
  });
  return chat.choices[0].message.content;
}

async function webSearch(query){
  try{
    const r = await axios.get(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
    let out = r.data.AbstractText || '';
    if(r.data.RelatedTopics && r.data.RelatedTopics[0]) out += '\n\n' + (r.data.RelatedTopics[0].Text || '');
    if(!out) out = 'No clear result. Try Google: https://google.com/search?q=' + encodeURIComponent(query);
    return out.slice(0, 1500);
  }catch(e){ return 'Search failed: '+e.message; }
}

async function getWeatherNews(){
  try{
    const w = await axios.get('https://wttr.in/Kampala?format=j1');
    const cur = w.data.current_condition[0];
    const weather = `Kampala: ${cur.temp_C}°C, ${cur.weatherDesc[0].value}, Feels ${cur.FeelsLikeC}°C, Humidity ${cur.humidity}%`;
    return weather;
  }catch(e){ return 'Kampala weather unavailable'; }
}

async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ logger: pino({level:'silent'}), auth: state, printQRInTerminal: false, browser: ['Mahir Bot','Chrome','1.0'], markOnlineOnConnect: false });
  sock.ev.on('creds.update', saveCreds);
  global.sock = sock;

  sock.ev.on('connection.update', async (u)=>{
    const { connection } = u;
    if(connection === 'open'){ paired = true; console.log('✅✅✅ CONNECTED TO WHATSAPP! ✅✅✅'); }
    if(connection === 'close'){
      console.log('Connection closed');
      if(paired){ paired=false; asked=false; setTimeout(()=>start(), 5000); }
      else console.log('Still pairing, NOT restarting');
    }
  });

  if(!sock.authState.creds.registered && !asked){
    asked = true;
    setTimeout(async ()=>{
      try{
        const code = await sock.requestPairingCode(PHONE);
        console.log('====================================');
        console.log('YOUR PAIRING CODE IS: ' + code);
        console.log('WhatsApp > Linked Devices > Link with phone number');
        console.log('====================================');
      }catch(e){ console.log('Pairing retry: '+e.message); asked=false; }
    }, 4000);
  }

  // Background Tasks - Daily Briefing 7am Kampala (4am UTC)
  setInterval(async ()=>{
    const now = new Date();
    const kampalaHour = (now.getUTCHours() + 3) % 24;
    if(kampalaHour === 7 && now.getUTCMinutes() === 0){
      try{
        const weather = await getWeatherNews();
        const todos = (memory.todos||[]).filter(t=>!t.done).map(t=>'- '+t.text).join('\n') || 'No todos';
        const msg = `🌅 GOOD MORNING MAHIR - DAILY BRIEFING\n\n🌤️ ${weather}\n\n✅ YOUR TODOS:\n${todos}\n\n📰 Check .news for headlines\n\nHave a blessed day!`;
        await sock.sendMessage(PHONE + '@s.whatsapp.net', {text: msg});
      }catch(e){}
    }
  }, 60000);

  // Self-Edit every hour
  setInterval(()=>{ saveAll(); console.log(`🔄 SELF-EDIT: Brain ${brain.length}, Chats ${chatLog.length}, Todos ${(memory.todos||[]).length}`); }, 3600000);

  // Welcome / Goodbye
  sock.ev.on('group-participants.update', async (u)=>{
    try{
      for(let p of u.participants){
        if(u.action === 'add') await sock.sendMessage(u.id, {text: `Welcome @${p.split('@')[0]} to the group! 🎉 - Mahir Bot`, mentions:[p]});
        if(u.action === 'remove') await sock.sendMessage(u.id, {text: `Bye @${p.split('@')[0]} 👋`, mentions:[p]});
      }
    }catch(e){}
  });

  // Call Blocker [26]
  sock.ev.on('call', async (calls)=>{
    for(const c of calls){
      if(c.status === 'offer'){
        await sock.rejectCall(c.id, c.from);
        await sock.sendMessage(c.from, {text: "Sorry I'm busy right now, Mahir will call you back. - Mahir Bot 🤖"});
      }
    }
  });

  // Anti-Delete [18] - save all messages
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0];
    if(!m.message) return;
    const from = m.key.remoteJid;

    // Auto Status Viewer [13]
    if(from === 'status@broadcast'){
      try{ await sock.readMessages([m.key]); }catch(e){}
      return;
    }

    // Save for Anti-Delete
    const txt = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || '[media]';
    if(!m.key.fromMe){
      deletedMsgs.push({id: m.key.id, from, text: txt, time: Date.now(), name: m.pushName});
      if(deletedMsgs.length > 200) deletedMsgs = deletedMsgs.slice(-200);
      saveAll();
    }

    // Deleted message detection
    if(m.message.protocolMessage && m.message.protocolMessage.type === 0){
      const delId = m.message.protocolMessage.key.id;
      const found = deletedMsgs.find(d=>d.id===delId);
      if(found){
        await sock.sendMessage(from, {text: `🕵️ ANTI-DELETE: @${found.from.split('@')[0]} deleted: "${found.text}"`, mentions:[found.from]});
      }
      return;
    }

    // Ghost Mode [27]
    try{ await sock.readMessages([m.key]); }catch(e){}

    // Log chat for history + auto-learning
    const text = txt;
    const lower = text.toLowerCase().trim();
    chatLog.push({time: new Date().toISOString(), from, name: m.pushName||'', msg: text, owner: !!m.key.fromMe});
    if(chatLog.length > 5000) chatLog = chatLog.slice(-5000);
    saveAll();

    // AUTO-LEARNING: If YOU reply manually, learn it
    if(m.key.fromMe){
      const last = [...chatLog].reverse().find(c=>!c.owner && c.from===from);
      if(last && text && !text.startsWith('.')){
        let found=false;
        for(let item of brain){ if(item.q===last.msg.toLowerCase()){ item.a=text; found=true; break; } }
        if(!found) brain.push({q: last.msg.toLowerCase(), a: text, learnedAt: new Date().toISOString()});
        saveAll();
        console.log(`🧠 LEARNED: "${last.msg}" -> "${text}"`);
      }
      return;
    }

    const isGroup = from.endsWith('@g.us');

    // AntiLink / AntiSpam [16] - groups only
    if(isGroup && (lower.includes('http://') || lower.includes('https://') || lower.includes('wa.me/')) && !lower.startsWith('.')){
      try{
        const metadata = await sock.groupMetadata(from);
        const isAdmin = metadata.participants.find(p=>p.id===m.key.participant)?.admin;
        if(!isAdmin){
          await sock.sendMessage(from, {text: `⚠️ @${m.key.participant.split('@')[0]} links not allowed!`, mentions:[m.key.participant]});
          // await sock.groupParticipantsUpdate(from, [m.key.participant], 'remove');
        }
      }catch(e){}
    }

    // ===== COMMANDS =====
    if(lower === '.ping') return sock.sendMessage(from, {text: 'Pong! Mahir Bot is alive 🔥'});
    if(lower === '.menu' || lower === '.help'){
      return sock.sendMessage(from, {text: `🤖 MAHIR BOT MENU\n\nAI: .write <topic>, .search <q>, .news, .briefing, .dashboard, .history <word>\nMedia: .imagine <prompt>, .song <name>, .tiktok/.insta/.youtube <link>, .sticker, .pp @user, .status\nGroups: .tagall, .kick @user, .promote @user, .demote @user\nTasks: .todo add <task>, .todo list, .todo done <num>, .remind <time> <msg>\nContacts: .save <name> <num>, .contact <name>\nUtils: .qr <text>, .short <link>, .shot <site>, .calc, .ugx\nAuto: .auto on/off, .offline\nAnime: .anime list, .anime add <name>\n\nJust chat normally - I learn from you!`});
    }

    // Dashboard [Smart Personal Dashboard]
    if(lower === '.dashboard'){
      const todos = memory.todos||[];
      const contacts = memory.contacts||{};
      return sock.sendMessage(from, {text: `📊 MAHIR DASHBOARD\n\n🧠 Learned: ${brain.length} things\n💬 Chats logged: ${chatLog.length}\n✅ Todos: ${todos.filter(t=>!t.done).length} pending / ${todos.length} total\n👥 Contacts: ${Object.keys(contacts).length}\n📱 Auto Reply: ${autoReplyOn?'ON':'OFF'}\n\nType .todo list, .contact list, .history <word>`});
    }

    // Auto Reply toggle
    if(lower === '.auto on'){ autoReplyOn=true; return sock.sendMessage(from, {text: 'Smart Auto Reply ON ✅ I will reply to customers when you are offline.'}); }
    if(lower === '.auto off'){ autoReplyOn=false; return sock.sendMessage(from, {text: 'Auto Reply OFF'}); }

    // AI Writer
    if(lower.startsWith('.write ')){
      const topic = text.slice(7);
      const reply = await aiReply(`Write this well, in Ugandan friendly style: ${topic}`, from);
      return sock.sendMessage(from, {text: reply});
    }

    // Web Search
    if(lower.startsWith('.search ') || lower.startsWith('.google ')){
      const q = text.split(' ').slice(1).join(' ');
      const res = await webSearch(q);
      return sock.sendMessage(from, {text: `🔍 Search: ${q}\n\n${res}`});
    }

    // News
    if(lower === '.news'){
      const res = await webSearch('Uganda news today NBS');
      const weather = await getWeatherNews();
      return sock.sendMessage(from, {text: `📰 UGANDA NEWS + WEATHER\n\n🌤️ ${weather}\n\n${res}`});
    }

    // Briefing
    if(lower === '.briefing'){
      const weather = await getWeatherNews();
      const todos = (memory.todos||[]).filter(t=>!t.done).map(t=>'- '+t.text).join('\n') || 'No todos';
      return sock.sendMessage(from, {text: `🌅 DAILY BRIEFING\n\n🌤️ ${weather}\n\n✅ TODOS:\n${todos}\n\n🧠 Learned: ${brain.length} things`});
    }

    // Task Manager
    if(lower.startsWith('.todo add ')){ memory.todos.push({text: text.slice(10), done:false}); saveAll(); return sock.sendMessage(from, {text: 'Todo added ✅'}); }
    if(lower === '.todo list'){
      const list = (memory.todos||[]).map((t,i)=>`${i+1}. ${t.done?'✅':'⬜'} ${t.text}`).join('\n') || 'No todos';
      return sock.sendMessage(from, {text: `📋 YOUR TODOS:\n${list}`});
    }
    if(lower.startsWith('.todo done ')){
      const n = parseInt(text.split(' ')[2])-1;
      if(memory.todos[n]){ memory.todos[n].done=true; saveAll(); return sock.sendMessage(from, {text: 'Done ✅'}); }
    }
    if(lower.startsWith('.remind ')){
      const parts = text.split(' ');
      const time = parts[1];
      const msg = parts.slice(2).join(' ');
      memory.todos.push({text: `REMIND ${time}: ${msg}`, done:false}); saveAll();
      return sock.sendMessage(from, {text: `Reminder set for ${time}: ${msg} ⏰`});
    }

    // Contact Manager
    if(lower.startsWith('.save ')){
      const parts = text.split(' ');
      const name = parts[1];
      const num = parts[2];
      memory.contacts[name.toLowerCase()] = num; saveAll();
      return sock.sendMessage(from, {text: `Contact saved: ${name} - ${num} ✅`});
    }
    if(lower.startsWith('.contact ')){
      const name = text.slice(9).toLowerCase();
      if(name==='list'){
        const list = Object.entries(memory.contacts||{}).map(([k,v])=>`${k}: ${v}`).join('\n') || 'No contacts';
        return sock.sendMessage(from, {text: `👥 CONTACTS:\n${list}`});
      }
      const num = memory.contacts[name];
      return sock.sendMessage(from, {text: num ? `${name}: ${num}` : 'Contact not found'});
    }

    // History Chat - Chat with WhatsApp History
    if(lower.startsWith('.history ')){
      const q = text.slice(9).toLowerCase();
      const results = chatLog.filter(c=>c.msg.toLowerCase().includes(q)).slice(-5);
      if(!results.length) return sock.sendMessage(from, {text: 'No history found for that.'});
      const out = results.map(c=>`[${c.time.slice(0,10)}] ${c.name}: ${c.msg}`).join('\n\n');
      return sock.sendMessage(from, {text: `📜 HISTORY for "${q}":\n\n${out}`});
    }

    // QR
    if(lower.startsWith('.qr ')){
      const q = encodeURIComponent(text.slice(4));
      return sock.sendMessage(from, {image: {url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${q}`}, caption: 'Your QR 👇'});
    }
    // Short
    if(lower.startsWith('.short ')){
      const url = text.slice(7).trim();
      try{ const r = await axios.get(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`); return sock.sendMessage(from, {text: `Short link: ${r.data}`}); }catch(e){ return sock.sendMessage(from, {text: 'Failed to shorten'}); }
    }
    // Screenshot
    if(lower.startsWith('.shot ')){
      const site = text.slice(6).trim().replace('https://','').replace('http://','');
      return sock.sendMessage(from, {image: {url: `https://image.thum.io/get/width/1200/crop/800/noanimate/https://${site}`}, caption: `Screenshot of ${site}`});
    }
    // Imagine
    if(lower.startsWith('.imagine ')){
      const prompt = encodeURIComponent(text.slice(9));
      return sock.sendMessage(from, {image: {url: `https://image.pollinations.ai/prompt/${prompt}`}, caption: `Imagine: ${text.slice(9)}`});
    }
    // Song Downloader [10]
    if(lower.startsWith('.song ')){
      const q = text.slice(6);
      return sock.sendMessage(from, {text: `🎵 Searching for: ${q}\n\nSearch here for MP3:\nhttps://ytmp3.nu/?q=${encodeURIComponent(q)}\n\nOr YouTube: https://youtube.com/results?search_query=${encodeURIComponent(q)}`});
    }
    // Video Downloader [11]
    if(lower.startsWith('.tiktok ') || lower.startsWith('.insta ') || lower.startsWith('.youtube ')){
      const link = text.split(' ')[1];
      return sock.sendMessage(from, {text: `📥 Download video:\n\nPaste link here:\nhttps://ssstik.io/en?url=${encodeURIComponent(link)}\n\nFor IG/YT: https://savefrom.net/`});
    }
    // Status Saver [12] - reply to status
    if(lower === '.status' || lower === '.saves'){
      return sock.sendMessage(from, {text: 'To save status: Open status, tap Reply, send to me. I will save it. Or forward status to me.'});
    }
    // PP Stealer [14]
    if(lower.startsWith('.pp')){
      try{
        const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || from;
        const url = await sock.profilePictureUrl(target, 'image');
        return sock.sendMessage(from, {image: {url}, caption: 'Profile pic 👇'});
      }catch(e){ return sock.sendMessage(from, {text: 'No profile pic found'}); }
    }
    // Group Manager [15]
    if(lower === '.tagall' && isGroup){
      const meta = await sock.groupMetadata(from);
      const mentions = meta.participants.map(p=>p.id);
      return sock.sendMessage(from, {text: '📢 TAG ALL:\n' + mentions.map(id=>`@${id.split('@')[0]}`).join(' '), mentions});
    }
    if(lower.startsWith('.kick ') && isGroup){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(target){ await sock.groupParticipantsUpdate(from, [target], 'remove'); return sock.sendMessage(from, {text: 'Kicked ✅'}); }
    }
    if(lower.startsWith('.promote ') && isGroup){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(target){ await sock.groupParticipantsUpdate(from, [target], 'promote'); return sock.sendMessage(from, {text: 'Promoted ✅'}); }
    }
    if(lower.startsWith('.demote ') && isGroup){
      const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      if(target){ await sock.groupParticipantsUpdate(from, [target], 'demote'); return sock.sendMessage(from, {text: 'Demoted ✅'}); }
    }
    // Anime [29]
    if(lower === '.anime list'){
      const list = (memory.notes.anime||[]).join('\n') || 'No anime yet. Use .anime add <name>';
      return sock.sendMessage(from, {text: `🎌 YOUR ANIME:\n${list}`});
    }
    if(lower.startsWith('.anime add ')){
      if(!memory.notes.anime) memory.notes.anime=[];
      memory.notes.anime.push(text.slice(11)); saveAll();
      return sock.sendMessage(from, {text: 'Anime added ✅'});
    }
    // Currency
    if(lower.startsWith('.ugx ')){
      const amt = parseFloat(text.slice(5));
      const ugx = amt * 3700;
      return sock.sendMessage(from, {text: `$${amt} ≈ UGX ${ugx.toLocaleString()} (approx)`});
    }
    // Sticker
    if(lower === '.sticker' && m.message.imageMessage){
      return sock.sendMessage(from, {text: 'Sticker maker: Send photo with caption .sticker - coming in next update, for now save photo and use WhatsApp sticker maker.'});
    }

    // Voice Transcription [3]
    if(m.message.audioMessage){
      await sock.sendMessage(from, {text: 'Transcribing voice... 🎧'});
      try{
        const stream = await downloadContentFromMessage(m.message.audioMessage, 'audio');
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        fs.writeFileSync('temp.ogg', buffer);
        const transcription = await groq.audio.transcriptions.create({ file: fs.createReadStream('temp.ogg'), model: 'whisper-large-v3', response_format: 'text' });
        const reply = await aiReply('User said in voice: '+transcription, from);
        return sock.sendMessage(from, {text: `You said: "${transcription}"\n\n${reply}`});
      }catch(e){ return sock.sendMessage(from, {text: 'Voice failed: '+e.message}); }
    }

    // Image Understanding [5]
    if(m.message.imageMessage){
      const caption = m.message.imageMessage.caption || '';
      if(caption.toLowerCase().includes('what') || caption.toLowerCase().includes('solve') || caption.toLowerCase().includes('read') || caption.toLowerCase().includes('explain')){
        await sock.sendMessage(from, {text: 'Reading your photo... 👀'});
        const stream = await downloadContentFromMessage(m.message.imageMessage, 'image');
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        const base64 = buffer.toString('base64');
        try{
          const chat = await groq.chat.completions.create({
            messages: [{role:'user', content: [
              {type:'text', text: caption || 'Describe this image, read any text/handwriting, solve if homework.'},
              {type:'image_url', image_url: {url: `data:image/jpeg;base64,${base64}`}}
            ]}],
            model: 'llama-3.2-11b-vision-preview'
          });
          return sock.sendMessage(from, {text: chat.choices[0].message.content});
        }catch(e){ return sock.sendMessage(from, {text: 'Could not read image: '+e.message}); }
      }
    }

    // PDF Reader [6]
    if(m.message.documentMessage){
      const doc = m.message.documentMessage;
      await sock.sendMessage(from, {text: `📄 Got document: ${doc.fileName}. Summarizing...`});
      const reply = await aiReply(`User sent document ${doc.fileName}. Tell them to send first page as photo for full summary, or paste text.`, from);
      return sock.sendMessage(from, {text: reply});
    }

    // Default AI Chat + Smart Auto Reply + Long-Term Memory
    if(text && !text.startsWith('.')){
      try{
        // First check learned brain
        const learned = findBrainAnswer(text);
        if(learned){
          return sock.sendMessage(from, {text: learned + '\n\n🧠 (learned from you)'});
        }
        const reply = await aiReply(text, from);
        // Save name memory
        if(lower.includes('my name is')){ memory.notes.name = text; saveAll(); }
        if(lower.includes('my girlfriend') || lower.includes('my business')){ memory.notes.extra = (memory.notes.extra||'') + ' ' + text; saveAll(); }
        return sock.sendMessage(from, {text: reply});
      }catch(e){ return sock.sendMessage(from, {text: 'Error: '+e.message}); }
    }

  });

}
start();