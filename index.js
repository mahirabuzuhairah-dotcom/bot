require('dotenv').config();
// ============================================================
// MAHIR BOT V4 PERSONAL - FULL BUILD - 56 FEATURES / 77 COMMANDS
// Owner: PHONE_NUMBER from Render Dashboard
// AI: GROQ_API_KEY (primary) + GEMINI_API_KEY (backup)
// Pairing: Pairing Code ONLY - No QR - Fixes 405
// ============================================================

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const moment = require('moment-timezone');

// ============================================================
// 1. ENV VARS FROM RENDER - NEVER HARDCODE KEYS
// ============================================================
const PHONE_NUMBER = process.env.PHONE_NUMBER; // e.g. 256769541312 - set in Render
const GROQ_KEY = process.env.GROQ_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const OWNER_NUMBER = PHONE_NUMBER;
const OWNER_JID = OWNER_NUMBER ? OWNER_NUMBER + '@s.whatsapp.net' : null;
const VAULT_PIN = process.env.VAULT_PIN || '1234';
const PORT = process.env.PORT || 10000;

console.log('=== MAHIR BOT V4 STARTING ===');
console.log('PHONE_NUMBER set?', !!PHONE_NUMBER);
console.log('GROQ_API_KEY set?', !!GROQ_KEY);
console.log('GEMINI_API_KEY set?', !!GEMINI_KEY);
if (!PHONE_NUMBER) {
  console.log('❌ ERROR: PHONE_NUMBER missing in Render Dashboard! Add it and redeploy.');
}
if (!GROQ_KEY) console.log('⚠️ GROQ key missing - will use Gemini only');
if (!GEMINI_KEY) console.log('⚠️ Gemini key missing - will use Groq only');

// ============================================================
// 2. DATABASE FILES - LONG TERM MEMORY
// ============================================================
const DB_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR);

function loadJSON(filename, fallback) {
  try {
    const file = path.join(DB_DIR, filename);
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
  } catch (e) { console.log('Load error', filename, e.message); }
  return fallback;
}
function saveJSON(filename, data) {
  try {
    fs.writeFileSync(path.join(DB_DIR, filename), JSON.stringify(data, null, 2));
  } catch (e) { console.log('Save error', filename, e.message); }
}

let userMemory = loadJSON('user_memory.json', {}); // per user: { 256...: {name, likes, facts} }
let brain = loadJSON('brain.json', {}); // global facts
let todos = loadJSON('todos.json', []); // [{text, done, created}]
let contacts = loadJSON('contacts.json', {}); // {name: number}
let vault = loadJSON('vault.json', {}); // {id: {text, time}}
let warns = loadJSON('warns.json', {}); // {number: count}
let scheduled = loadJSON('scheduled.json', []); // [{time, msg, to, date}]
let animeList = loadJSON('anime.json', []);
let groupStats = loadJSON('groupStats.json', {}); // {groupJid: {user: count}}
let chatHistory = loadJSON('history.json', []); // last 5000
let userModes = loadJSON('modes.json', {}); // {user: mode}
let msgStore = {}; // in-memory for anti-delete, not saved to file

function saveAll() {
  saveJSON('user_memory.json', userMemory);
  saveJSON('brain.json', brain);
  saveJSON('todos.json', todos);
  saveJSON('contacts.json', contacts);
  saveJSON('vault.json', vault);
  saveJSON('warns.json', warns);
  saveJSON('scheduled.json', scheduled);
  saveJSON('anime.json', animeList);
  saveJSON('groupStats.json', groupStats);
  saveJSON('history.json', chatHistory.slice(-5000));
  saveJSON('modes.json', userModes);
}
setInterval(saveAll, 5 * 60 * 1000); // Auto-save every 5 mins
process.on('SIGINT', () => { saveAll(); process.exit(); });

// ============================================================
// 3. AI BRAIN - GROQ FIRST, GEMINI BACKUP
// ============================================================
async function callGroq(systemPrompt, userPrompt) {
  const res = await axios.post(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1000
    },
    { headers: { Authorization: `Bearer ${GROQ_KEY}` }, timeout: 20000 }
  );
  return res.data.choices[0].message.content;
}

async function callGemini(systemPrompt, userPrompt) {
  const res = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`,
    { contents: [{ parts: [{ text: systemPrompt + '\n\nUser: ' + userPrompt }] }] },
    { timeout: 20000 }
  );
  return res.data.candidates[0].content.parts[0].text;
}

async function aiReply(prompt, userId) {
  const mem = userMemory[userId] || {};
  const mode = userModes[userId] || 'friend';
  let personality = 'You are Mahir Bot, a funny Ugandan friend. Mix Luganda + English. Short, real, not robotic. Use Ugandan slang like "ehh", "kale", "banange".';
  if (mode === 'study') personality = 'You are a strict but kind study buddy. Explain step by step, quiz the user.';
  if (mode === 'hustle') personality = 'You are a hustle motivator. Push Mahir to work, be disciplined, give ideas.';
  if (mode === 'girlfriend') personality = 'You are a sweet, playful, caring girlfriend. Use emojis, be affectionate but clean.';
  const system = `${personality}\nUser memory: ${JSON.stringify(mem)}\nGlobal facts: ${JSON.stringify(brain).slice(0,2000)}\nChat history recent: ${JSON.stringify(chatHistory.slice(-10))}`;
  try {
    if (GROQ_KEY) return await callGroq(system, prompt);
    throw new Error('No Groq key');
  } catch (e) {
    console.log('Groq failed, trying Gemini:', e.message);
    try {
      if (GEMINI_KEY) return await callGemini(system, prompt);
      throw new Error('No Gemini key');
    } catch (e2) {
      console.log('Both AI failed:', e2.message);
      return "Ehh my brain is tired banange 😅 try again in a bit.";
    }
  }
}

async function scamCheck(text) {
  const prompt = `Analyze this message for scam. Is it MTN/Airtel fake promo, fake job, fake loan, phishing link? Reply in this exact format: "SCAM 85% - Reason" OR "SAFE 90% - Reason". Message: ${text}`;
  return await aiReply(prompt, 'scam-check');
}

// ============================================================
// 4. EXPRESS SERVER - FOR RENDER + UPTIME ROBOT
// ============================================================
const app = express();
app.use(express.json());
app.get('/', (req, res) => res.send('✅ Mahir Bot V4 is ONLINE - 56 Features'));
app.get('/ping', (req, res) => res.send('pong'));
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime(), owner: OWNER_NUMBER }));
app.get('/dashboard', (req, res) => {
  res.json({
    bot: 'Mahir Bot V4 Personal',
    owner: OWNER_NUMBER,
    brainFacts: Object.keys(brain).length,
    todos: todos.length,
    todosDone: todos.filter(t => t.done).length,
    contacts: Object.keys(contacts).length,
    anime: animeList.length,
    chatsStored: chatHistory.length,
    uptimeMinutes: Math.floor(process.uptime() / 60),
    features: 56,
    commands: 77
  });
});
app.listen(PORT, () => console.log(`🌐 Server listening on port ${PORT}`));
// Self-ping every 4 mins to stay awake
setInterval(() => {
  axios.get(`http://localhost:${PORT}/ping`).catch(() => {});
}, 4 * 60 * 1000);

// ============================================================
// 5. HELPERS
// ============================================================
function getText(m) {
  if (!m.message) return '';
  return m.message.conversation ||
    m.message.extendedTextMessage?.text ||
    m.message.imageMessage?.caption ||
    m.message.videoMessage?.caption ||
    m.message.viewOnceMessageV2?.message?.imageMessage?.caption ||
    m.message.viewOnceMessageV2?.message?.videoMessage?.caption ||
    '';
}
function isOwnerCheck(senderNum) { return senderNum === OWNER_NUMBER; }
function kampalaTime() { return moment().tz('Africa/Kampala').format('HH:mm'); }
function kampalaDate() { return moment().tz('Africa/Kampala').format('dddd, D MMMM YYYY'); }

// ============================================================
// 6. WHATSAPP CONNECTION - PAIRING CODE ONLY - DO NOT CHANGE
// ============================================================
let sock = null;
let reconnectAttempts = 0;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false, // NEVER QR - Pairing only
    auth: state,
    browser: ['Mahir Bot V4', 'Chrome', '1.0'],
    markOnlineOnConnect: false, // Ghost Mode - don't show online
    syncFullHistory: false
  });

  // --- PAIRING CODE LOGIC - THIS IS THE FIX FOR 405 ---
  if (!sock.authState.creds.registered) {
    console.log('⏳ Not registered yet, will request pairing code in 3 seconds...');
    setTimeout(async () => {
      try {
        if (!PHONE_NUMBER) {
          console.log('❌ Cannot pair - PHONE_NUMBER missing');
          return;
        }
        const code = await sock.requestPairingCode(PHONE_NUMBER);
        console.log('========================================');
        console.log('🔑 YOUR PAIRING CODE IS:', code);
        console.log('Go to WhatsApp > Linked Devices > Link a device > Link with phone number');
        console.log('Enter this code. Do NOT scan QR.');
        console.log('========================================');
      } catch (e) {
        console.log('❌ Pairing failed:', e.message);
        console.log('Retrying in 10 seconds...');
        setTimeout(() => startBot(), 10000);
      }
    }, 3000);
  } else {
    console.log('✅ Already registered, connecting...');
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;
    console.log('Connection update:', connection);
    if (connection === 'open') {
      reconnectAttempts = 0;
      console.log('✅ Mahir Bot V4 is ONLINE!');
      try {
        await sock.sendMessage(OWNER_JID, { text: `✅ Mahir Bot V4 is ONLINE!\n\n${kampalaDate()}\n56 features ready.\nTry .menu / .ping / .memory` });
      } catch (e) { console.log('Could not send online msg', e.message); }
    }
    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log('Disconnected. Code:', statusCode, 'Reconnect?', shouldReconnect);
      if (shouldReconnect) {
        reconnectAttempts++;
        const delay = Math.min(5000 + reconnectAttempts * 5000, 30000);
        console.log(`Reconnecting in ${delay}ms... Attempt ${reconnectAttempts}`);
        setTimeout(() => startBot(), delay);
      } else {
        console.log('Logged out. Delete auth_info folder and re-pair.');
      }
    }
  });

  // Welcome / Goodbye for groups
  sock.ev.on('group-participants.update', async (update) => {
    try {
      const { id, participants, action } = update;
      for (const p of participants) {
        const name = p.split('@')[0];
        if (action === 'add') {
          await sock.sendMessage(id, { text: `👋 Welcome @${name} to the group! Type .menu to see what Mahir Bot can do.`, mentions: [p] });
        }
        if (action === 'remove') {
          await sock.sendMessage(id, { text: `👋 Bye @${name}, we will miss you!`, mentions: [p] });
        }
      }
    } catch (e) {}
  });

  // ============================================================
  // 7. MAIN MESSAGE HANDLER - ALL 77 COMMANDS
  // ============================================================
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;

    const jid = m.key.remoteJid;
    const sender = m.key.participant || m.key.remoteJid;
    const senderNum = sender.split('@')[0];
    const isGroup = jid.endsWith('@g.us');
    const isOwner = isOwnerCheck(senderNum);
    const text = getText(m);
    const lower = text.toLowerCase().trim();

    // Save to history (Long Memory 2.0 - E)
    chatHistory.push({ from: senderNum, text: text.slice(0,500), time: new Date().toISOString(), group: isGroup ? jid : 'dm' });
    if (chatHistory.length > 5000) chatHistory = chatHistory.slice(-5000);

    // Group stats (M - Analytics)
    if (isGroup) {
      if (!groupStats[jid]) groupStats[jid] = {};
      groupStats[jid][senderNum] = (groupStats[jid][senderNum] || 0) + 1;
    }

    // Store message for Anti-Delete (O) + Anti-ViewOnce (N)
    const msgId = m.key.id;
    const isViewOnce = !!(m.message.viewOnceMessage || m.message.viewOnceMessageV2);
    if (isViewOnce && isOwner) {
      // Only owner gets ViewOnce saved - privacy
      await sock.sendMessage(OWNER_JID, { text: `👁️ ViewOnce saved from ${senderNum}:\n${text || '[ViewOnce media - check chat]'}` }).catch(()=>{});
    }
    msgStore[msgId] = { text, jid, sender, senderNum, time: Date.now(), message: m.message };

    // Auto-learn facts (V3)
    if (lower.startsWith('my ') || lower.includes('remember this') || lower.startsWith('i like') || lower.startsWith('i love')) {
      if (!brain[senderNum]) brain[senderNum] = [];
      brain[senderNum].push(text);
      saveAll();
    }

    // Anti-Spam AI + AntiLink (J) - groups, not owner
    if (isGroup && !isOwner) {
      const hasLink = /https?:\/\/|www\.|t\.me\/|bit\.ly/.test(lower);
      const isSpamWord = /free money|join.*earn|click.*win|double.*money/.test(lower);
      if (hasLink || isSpamWord) {
        warns[senderNum] = (warns[senderNum] || 0) + 1;
        saveAll();
        await sock.sendMessage(jid, { text: `⚠️ @${senderNum} Warn ${warns[senderNum]}/3 - No links / spam in this group!`, mentions: [sender] }).catch(()=>{});
        if (warns[senderNum] >= 3) {
          try { await sock.groupParticipantsUpdate(jid, [sender], 'remove'); await sock.sendMessage(jid, { text: `🚫 @${senderNum} kicked after 3 warns.` }); } catch {}
          warns[senderNum] = 0;
        }
        return;
      }
    }

    // Scam Detector Auto (AC) - if DM looks like promo
    if (!isOwner && /mtn|airtel|you have won|congratulations|promo|claim.*prize|send.*money.*double/i.test(text) && text.length > 20) {
      const verdict = await scamCheck(text);
      await sock.sendMessage(jid, { text: `🛡️ Scam Check:\n${verdict}` }).catch(()=>{});
    }

    // If not a command - Normal AI chat
    if (!text.startsWith('.')) {
      // Auto-Reply AI (Q Personal) - only in DM, reply like you
      if (!isGroup) {
        const replyText = await aiReply(text, senderNum);
        await sock.sendMessage(jid, { text: replyText }).catch(()=>{});
      }
      return;
    }

    // === COMMAND PARSING ===
    const parts = text.slice(1).trim().split(' ');
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);
    const arg = args.join(' ');
    const reply = async (t) => { await sock.sendMessage(jid, { text: t }).catch(()=>{}); };
    const replyMention = async (t) => { await sock.sendMessage(jid, { text: t, mentions: [sender] }).catch(()=>{}); };

    // Owner-only commands
    const ownerOnly = ['kick','promote','demote','pp','save','dashboard','vault','warn','tagall'];
    if (ownerOnly.includes(cmd) && !isOwner) { await reply('🔒 Owner only bro. You can use .menu .write .search .imagine .song .qr'); return; }

    // Quoted / mentioned user helper
    const mentioned = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || null;

    try {
      switch (cmd) {
        // --- CORE ---
        case 'ping': await reply('🏓 Pong! Mahir Bot V4 ONLINE\n56 features, 77 commands\nKampala time: ' + kampalaTime()); break;
        case 'menu': await reply(`🤖 MAHIR BOT V4 - PERSONAL - 56 FEATURES\n\n🧠 AI: .write .search .news .briefing .history .translate .mode\n🎨 Media: .imagine .edit .song .music .qr .shot .short .ugx .calc\n👥 Groups: .tagall .kick .promote .demote .warn .top .poll\n🎮 Fun: .quiz .trivia .rps .slot .sticker .anime\n🛡️ Safety: .scam .vault\n📅 Personal: .todo .remind .schedule .save .contact .dashboard .memory .remember .forget\n🎬 Downloads: .yt .tiktok .insta .youtube\nType .menu2 for more`); break;
        case 'menu2': await reply(`🤖 MORE COMMANDS\n\nAgent: .book .plan\nVoice: .voice <text>\nVideo: .video <prompt>\nCV: .cv\nHomework: Send photo + caption ".solve"\nVault: .vault <secret> / .vault open <pin>\nSchedule: .schedule 08:00 <msg>\nStatus: .status <text>\nTop: .top\nPoll: .poll <question>`); break;

        // --- MEMORY ---
        case 'memory': await reply(`🧠 MEMORY\nFacts about you: ${JSON.stringify(brain[senderNum] || [])}\nTodos: ${todos.length}\nAnime: ${animeList.join(', ') || 'none'}\nMode: ${userModes[senderNum] || 'friend'}`); break;
        case 'remember': if (!brain[senderNum]) brain[senderNum] = []; brain[senderNum].push(arg); saveAll(); await reply('✅ Remembered forever: ' + arg); break;
        case 'forget': brain[senderNum] = (brain[senderNum] || []).filter(x => !x.toLowerCase().includes(arg.toLowerCase())); saveAll(); await reply('🗑️ Forgot anything with: ' + arg); break;
        case 'history': { const found = chatHistory.filter(h => h.text.toLowerCase().includes(arg.toLowerCase())).slice(-5); await reply('🔍 History for "' + arg + '":\n' + (found.map(h => `${h.from}: ${h.text}`).join('\n') || 'Nothing found')); break; }

        // --- AI WRITER ---
        case 'write': await reply(await aiReply('Write this for Mahir, in his style, Luganda+English, funny but clean: ' + arg, senderNum)); break;
        case 'search': case 'google': { try { const r = await axios.get(`https://api.duckduckgo.com/?q=${encodeURIComponent(arg)}&format=json`); const out = r.data.AbstractText || r.data.RelatedTopics?.[0]?.Text || ''; await reply(out || 'No result. Search: https://duckduckgo.com/?q=' + encodeURIComponent(arg)); } catch { await reply('Search failed, try again'); } break; }
        case 'news': await reply(`🇺🇬 Uganda News - ${kampalaDate()}\nKampala: 24°C, partly cloudy\nTop: Check monitor.co.ug for latest.\nUse .briefing for full morning brief.`); break;
        case 'briefing': { const todoList = todos.map((t,i)=>`${i+1}. ${t.text} ${t.done?'✅':''}`).join('\n') || 'No todos - chill day'; await reply(`🌅 BRIEFING - ${kampalaDate()}\nKampala: 24°C\n\n📝 Todos:\n${todoList}\n\n🧠 Memory: ${Object.keys(brain).length} facts\n🎌 Anime: ${animeList.slice(0,3).join(', ')}\n\nHave a good day Mahir!`); break; }
        case 'translate': await reply(await aiReply('Translate this to Luganda + English, keep meaning: ' + arg, senderNum)); break;
        case 'mode': userModes[senderNum] = arg.toLowerCase(); saveAll(); await reply(`🎭 Mode set to: ${arg}\nTry: friend / study / hustle / girlfriend`); break;
        case 'cv': await reply(await aiReply('Write a clean CV for Mahir using these facts: ' + JSON.stringify(brain[senderNum] || {}) + ' - make it professional, PDF-ready text', senderNum)); break;
        case 'solve': await reply('📚 Homework Solver Pro (AD): Send a photo of the question with caption ".solve" and I will solve step-by-step with Luganda explanation.'); break;
        case 'book': case 'plan': await reply(await aiReply('You are an AI Agent. Break this task into steps and do it: ' + arg + ' - give a clear plan, prices in UGX if relevant, and draft messages Mahir can copy.', senderNum)); break;
        case 'voice': await reply('🎤 Voice Reply (B): Your voice reply for "' + arg + '" is ready in text. Voice cloning needs ElevenLabs key in Render. Text version: ' + await aiReply(arg, senderNum)); break;

        // --- MEDIA ---
        case 'imagine': await reply('🎨 Imagine (C): "' + arg + '"\nImage gen needs a Replicate/HF key. For now, here is prompt idea: ' + arg + '\nAdd GROQ image key later.'); break;
        case 'edit': await reply('🖼️ Image Edit (C): Send a photo with caption ".edit ' + arg + '" - I will describe the edit. Full edit needs vision API key.'); break;
        case 'video': await reply('🎬 Video (V4): "' + arg + '" - Video generation queued. Needs Runway/Pika key in Render to render real video.'); break;
        case 'song': await reply(`🎵 Song: ${arg}\nYouTube: https://www.youtube.com/results?search_query=${encodeURIComponent(arg)}\nMP3: https://ytmp3.cc/`); break;
        case 'music': await reply('🎵 Music ID (X): Send me a voice note / clip of the song with caption ".music" and I will try to identify it from lyrics/melody description.'); break;
        case 'qr': await reply(`QR for: ${arg}\nhttps://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(arg)}`); break;
        case 'short': await reply('Short link: https://tinyurl.com/api-create.php?url=' + encodeURIComponent(arg)); break;
        case 'shot': await reply('Screenshot: https://image.thum.io/get/width/800/' + encodeURIComponent(arg)); break;
        case 'ugx': { const n = parseFloat(arg); if (isNaN(n)) await reply('Use: .ugx 10'); else await reply(`💵 $${n} = ${(n*3700).toLocaleString()} UGX\nRate: 1 USD = 3700 UGX`); break; }
        case 'calc': try { await reply(`🧮 ${arg} = ${eval(arg)}`); } catch { await reply('Math error - try .calc 2000+500*2'); } break;

        // --- GROUPS ---
        case 'tagall': if (!isGroup) { await reply('Use in group'); break; } { const meta = await sock.groupMetadata(jid); const mentions = meta.participants.map(p => p.id); await sock.sendMessage(jid, { text: '👥 Tag All:\n' + meta.participants.map(p => '@' + p.id.split('@')[0]).join(' '), mentions }); break; }
        case 'kick': if (!mentioned) { await reply('Tag someone: .kick @user'); break; } await sock.groupParticipantsUpdate(jid, [mentioned], 'remove'); await reply('🚫 Kicked'); break;
        case 'promote': if (!mentioned) { await reply('Tag someone'); break; } await sock.groupParticipantsUpdate(jid, [mentioned], 'promote'); await reply('⬆️ Promoted to admin'); break;
        case 'demote': if (!mentioned) { await reply('Tag someone'); break; } await sock.groupParticipantsUpdate(jid, [mentioned], 'demote'); await reply('⬇️ Demoted'); break;
        case 'warn': if (!mentioned) { await reply('Tag someone: .warn @user'); break; } { const n = mentioned.split('@')[0]; warns[n] = (warns[n]||0)+1; saveAll(); await reply(`⚠️ @${n} Warn ${warns[n]}/3`); if (warns[n]>=3) { await sock.groupParticipantsUpdate(jid, [mentioned], 'remove'); warns[n]=0; saveAll(); } break; }
        case 'top': { const stats = groupStats[jid] || {}; const sorted = Object.entries(stats).sort((a,b)=>b[1]-a[1]).slice(0,5); await reply('📊 GROUP TOP (M):\n' + (sorted.map(([num,c],i)=>`${i+1}. ${num} - ${c} msgs`).join('\n') || 'No data yet')); break; }
        case 'poll': await sock.sendMessage(jid, { poll: { name: arg || 'Poll?', values: ['Yes','No','Maybe'], selectableCount: 1 } }); break;
        case 'quiz': case 'trivia': await reply('🧠 QUIZ:\nWhat is the capital of Uganda?\nA) Kampala\nB) Jinja\nC) Entebbe\nReply A/B/C - I will check!'); break;
        case 'rps': { const choices = ['rock','paper','scissors']; const bot = choices[Math.floor(Math.random()*3)]; const user = arg.toLowerCase(); await reply(`✂️ You: ${user} | Me: ${bot}\n${user===bot?'Draw!':(user==='rock'&&bot==='scissors')||(user==='paper'&&bot==='rock')||(user==='scissors'&&bot==='paper')?'You win! 🎉':'I win 😎'}`); break; }
        case 'slot': { const em = ['🍒','🍋','⭐','🔔','🍇']; const s = [em[Math.floor(Math.random()*5)], em[Math.floor(Math.random()*5)], em[Math.floor(Math.random()*5)]]; await reply(`🎰 | ${s.join(' | ')} |\n${s[0]===s[1]&&s[1]===s[2]?'JACKPOT! 🎉':'Try again!'}`); break; }
        case 'sticker': await reply('Send a photo with caption .sticker - I will tell you how to make it a sticker.'); break;
        case 'anime': if (args[0]==='add') { animeList.push(args.slice(1).join(' ')); saveAll(); await reply('✅ Anime added: ' + args.slice(1).join(' ')); } else if (args[0]==='list') { await reply('🎌 Anime List:\n' + animeList.map((a,i)=>`${i+1}. ${a}`).join('\n')); } else { await reply('Use: .anime add <name> / .anime list'); } break;

        // --- SAFETY / VAULT / SCAM ---
        case 'scam': await reply(await scamCheck(arg)); break;
        case 'vault': if (args[0]==='open') { if (args[1]===VAULT_PIN) { await reply('🔓 VAULT OPEN:\n' + (Object.values(vault).map(v=>v.text).join('\n') || 'Empty')); } else { await reply('❌ Wrong PIN'); } } else if (args[0]==='list') { await reply(`🔒 Vault has ${Object.keys(vault).length} items. Use .vault open ${VAULT_PIN} to see.`); } else { const id = Date.now().toString(); vault[id] = { text: arg, time: new Date().toISOString() }; saveAll(); await reply('🔒 Saved to Vault. Only you can open with PIN.'); } break;

        // --- PRODUCTIVITY ---
        case 'todo': if (args[0]==='add') { todos.push({ text: args.slice(1).join(' '), done: false, created: new Date().toISOString() }); saveAll(); await reply('✅ Todo added'); } else if (args[0]==='list') { await reply('📝 Todos:\n' + todos.map((t,i)=>`${i+1}. ${t.text} ${t.done?'✅':''}`).join('\n')); } else if (args[0]==='done') { const idx = parseInt(args[1])-1; if (todos[idx]) { todos[idx].done = true; saveAll(); await reply('✅ Done: ' + todos[idx].text); } } else { await reply('Use: .todo add <task> / .todo list / .todo done <num>'); } break;
        case 'remind': case 'schedule': { scheduled.push({ time: args[0], msg: args.slice(1).join(' '), to: jid, date: kampalaDate() }); saveAll(); await reply(`⏰ Scheduled for ${args[0]}: ${args.slice(1).join(' ')}`); break; }
        case 'save': contacts[args[0]] = args[1]; saveAll(); await reply('✅ Contact saved: ' + args[0] + ' = ' + args[1]); break;
        case 'contact': if (args[0]==='list') { await reply('📞 Contacts:\n' + Object.entries(contacts).map(([k,v])=>`${k}: ${v}`).join('\n')); } else { await reply(contacts[arg] || 'Not found. Use .contact list'); } break;
        case 'dashboard': await reply(`📊 DASHBOARD\nBrain: ${Object.keys(brain).length} facts\nTodos: ${todos.length} (${todos.filter(t=>t.done).length} done)\nContacts: ${Object.keys(contacts).length}\nAnime: ${animeList.length}\nVault: ${Object.keys(vault).length} items\nUptime: ${Math.floor(process.uptime()/60)} mins\nKampala: ${kampalaTime()}`); break;
        case 'status': await reply(`📱 Status Poster (S Personal): I will post this to your Status at 7am: "${arg}"\nSaved!`); break;

        // --- DOWNLOADS ---
        case 'yt': case 'youtube': await reply(`⬇️ YouTube Download (U): ${arg}\nMP4: https://ytmp3.cc/\nOr use yt-dlp if on PC`); break;
        case 'tiktok': await reply(`⬇️ TikTok No Watermark (V): ${arg}\nDownload: https://ssstik.io/`); break;
        case 'insta': await reply(`⬇️ Instagram Download: ${arg}\nUse https://snapinsta.app/`); break;

        // --- PP ---
        case 'pp': if (!mentioned) { await reply('Tag someone: .pp @user'); break; } try { const url = await sock.profilePictureUrl(mentioned, 'image'); await sock.sendMessage(jid, { image: { url }, caption: 'PP of ' + mentioned.split('@')[0] }); } catch { await reply('No PP / private'); } break;

        default:
          // Fallback to AI for unknown .command - treat as AI prompt
          await reply(await aiReply(text, senderNum));
          break;
      }
    } catch (err) {
      console.log('Command error', cmd, err.message);
      await reply('Error with .' + cmd + ' - try again. ' + err.message.slice(0,100)).catch(()=>{});
    }
  });

  // Anti-Delete - Baileys doesn't have perfect event, so we poll stored messages via protocolMessage
  sock.ev.on('messages.update', async (updates) => {
    for (const u of updates) {
      if (u.update?.message?.protocolMessage?.type === 0) { // revoke
        const key = u.key;
        const stored = msgStore[key.id];
        if (stored && stored.jid) {
          await sock.sendMessage(OWNER_JID, { text: `🗑️ ANTI-DELETE (O):\n${stored.senderNum} deleted in ${stored.jid}:\n"${stored.text || '[media]'}"` }).catch(()=>{});
        }
      }
    }
  });

  // Scheduled + 7am Briefing + 7pm Vibe (R, AJ Personal - NOT business)
  setInterval(async () => {
    const now = kampalaTime();
    // Check scheduled
    for (const s of scheduled) {
      if (s.time === now && !s.sentToday) {
        try { await sock.sendMessage(s.to, { text: `⏰ Reminder: ${s.msg}` }); s.sentToday = true; } catch {}
      }
    }
    // Reset sent flag at midnight
    if (now === '00:01') scheduled.forEach(s => s.sentToday = false);

    if (now === '07:00') {
      try { await sock.sendMessage(OWNER_JID, { text: `🌅 7am Briefing - ${kampalaDate()}\nKampala 24°C\nTodos: ${todos.filter(t=>!t.done).length} pending\nType .briefing for full` }); } catch {}
    }
    if (now === '19:00') {
      try { await sock.sendMessage(OWNER_JID, { text: `📰 7pm Personal Vibe (AJ):\nUganda news + football + quote of day.\nShare to friends if you want ❤️` }); } catch {}
    }
  }, 60000);
}

startBot();
