// MAHIR BOT V3.4 FINAL - EVERYTHING - Owner 256769541312
// ALL V3 FEATURES + AUTONOMOUS + VOICE + SELF-EDIT + AUTO-FIX
// 1.AI Brain 2.Owner Lock 3.Chat 4.Media 5.Groups 6.Protection 7.Productivity 8.Utilities 9.24/7 10.Dashboard
require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const Groq = require('groq-sdk');
const fs = require('fs');
const axios = require('axios');
const { exec } = require('child_process');

const app = express();
app.use(express.json());
// ===== 9+10. PING + DASHBOARD =====
app.get('/', (req,res)=>res.send('Mahir Bot V3.4 FINAL - EVERYTHING - Owner: 256769541312 - ' + new Date().toISOString()));
app.get('/ping', (req,res)=>res.send('pong - Mahir Bot alive'));
app.get('/health', (req,res)=>{ try{ res.json({status:'online', version:'V3.4', autonomous:true, owner:'256769541312', uptime: Math.floor(process.uptime()), memory: userMemory.facts.length, brain: brain.length, chats: chatLog.length, todos: (memory.todos||[]).length, autoReply: autoReplyOn, voiceMode, contacts: Object.keys(memory.contacts||{}).length}); }catch(e){ res.json({status:'online'}); } });
app.get('/dashboard', (req,res)=>{ res.send(`<h1>Mahir Bot V3.4 Dashboard - EVERYTHING</h1><p>Owner: UKasha Mahir 256769541312 Kampala</p><p>Mode: AUTONOMOUS - No interference needed</p><p>🧠 Brain: ${brain.length} | 💬 Chats: ${chatLog.length} | 📌 Facts: ${userMemory.facts.length}</p><p>✅ Todos: ${(memory.todos||[]).filter(t=>!t.done).length} pending / ${(memory.todos||[]).length} total</p><p>👥 Contacts: ${Object.keys(memory.contacts||{}).length} | 🎌 Anime: ${(memory.notes.anime||[]).length}</p><p>🎤 Voice: ${voiceMode?'AUTO-ON':'OFF'} | 📩 Auto-Reply: ${autoReplyOn?'ON':'OFF'}</p><p>⏰ Uptime: ${Math.floor(process.uptime()/60)} mins | 🔧 Self-Edit: ENABLED</p><p>Features: 10 Sections - AI Brain, Owner Lock, Chat, Media, Groups, Protection, Productivity, Utilities, 24/7, Dashboard</p>`); });
const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log('Ping server on port '+PORT));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const PHONE = process.env.PHONE_NUMBER || '256769541312';
const OWNER = '256769541312';
let asked = false, paired = false, reconnectAttempts = 0;
let voiceMode = true; // AUTO-ON
let autoReplyOn = true; // AUTO-ON
let lastNewsSent = '', lastBriefingSent = '';

if(!fs.existsSync('memory.json')) fs.writeFileSync('memory.json', JSON.stringify({todos:[], contacts:{}, notes:{name:'UKasha Mahir', owner:'256769541312', location:'Kampala, Uganda', business:'', girlfriend:'', extra:'', anime:[]}, profile:{}}));
if(!fs.existsSync('brain.json')) fs.writeFileSync('brain.json', JSON.stringify([]));
if(!fs.existsSync('chat_log.json')) fs.writeFileSync('chat_log.json', JSON.stringify([]));
if(!fs.existsSync('deleted.json')) fs.writeFileSync('deleted.json', JSON.stringify([]));
if(!fs.existsSync('user_memory.json')) fs.writeFileSync('user_memory.json', JSON.stringify({facts:["Owner is UKasha Mahir, 256769541312, Kampala Uganda. Bot is Mahir Bot V3.4, Groq + Gemini, Owner locked, Autonomous, Self-Editing."], likes:[], dislikes:[], important:[]}));
if(!fs.existsSync('errors.json')) fs.writeFileSync('errors.json', JSON.stringify([]));

let memory = JSON.parse(fs.readFileSync('memory.json'));
let brain = JSON.parse(fs.readFileSync('brain.json'));
let chatLog = JSON.parse(fs.readFileSync('chat_log.json'));
let deletedMsgs = JSON.parse(fs.readFileSync('deleted.json'));
let userMemory = JSON.parse(fs.readFileSync('user_memory.json'));
let errorLog = JSON.parse(fs.readFileSync('errors.json'));

function saveAll(){ try{ fs.writeFileSync('memory.json', JSON.stringify(memory,null,2)); fs.writeFileSync('brain.json', JSON.stringify(brain,null,2)); fs.writeFileSync('chat_log.json', JSON.stringify(chatLog,null,2)); fs.writeFileSync('deleted.json', JSON.stringify(deletedMsgs,null,2)); fs.writeFileSync('user_memory.json', JSON.stringify(userMemory,null,2)); fs.writeFileSync('errors.json', JSON.stringify(errorLog,null,2)); }catch(e){ console.log('Save error', e.message); } }
function logError(msg){ errorLog.push({time:new Date().toISOString(), error:msg}); if(errorLog.length>50) errorLog=errorLog.slice(-50); saveAll(); }
process.on('uncaughtException', (err)=>{ console.log('⚠️ CRASH CAUGHT - AUTO FIXING:', err.message); logError(err.message); saveAll(); setTimeout(()=>process.exit(1), 5000); });
process.on('unhandledRejection', (err)=>{ console.log('Unhandled:', err?.message); logError('Unhandled: '+err?.message); });

// ===== SELF-EDIT =====
function editSelf(s,r){ try{ let c=fs.readFileSync('index.js','utf8'); if(!c.includes(s)) return {ok:false, msg:'Not found'}; c=c.replace(s,r); fs.writeFileSync('index.js', c); return {ok:true, msg:'Edited'}; }catch(e){ return {ok:false, msg:e.message}; } }
function addFeature(codeToAdd){ try{ let c=fs.readFileSync('index.js','utf8'); c=c.replace('start();', codeToAdd+'\nstart();'); fs.writeFileSync('index.js', c); return {ok:true, msg:'Added'}; }catch(e){ return {ok:false, msg:e.message}; } }

// ===== VOICE =====
async function sendVoice(sock, from, text){
  try{
    const clean = text.replace(/[*_~`#]/g,'').replace(/\n/g,' ').slice(0,180);
    if(!clean) return false;
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clean)}&tl=en&client=tw-ob`;
    const r = await axios.get(url, {responseType:'arraybuffer', headers:{'User-Agent':'Mozilla/5.0'}});
    await sock.sendMessage(from, {audio: Buffer.from(r.data), mimetype:'audio/mp4', ptt:true});
    return true;
  }catch(e){ console.log('Voice failed', e.message); return false; }
}

// ===== 1. AI BRAIN =====
function findBrainAnswer(msg){ msg=msg.toLowerCase(); let best=null,bestScore=0; for(let item of brain){ let words=item.q.toLowerCase().split(' '); let score=0; for(let w of words){ if(w.length>2 && msg.includes(w)) score++; } if(score>bestScore){ bestScore=score; best=item; } } if(best && bestScore>0) return best.a; return null; }
function getMemorySummary(){ return `Owner: UKasha Mahir, ${OWNER}, Kampala. Notes: ${JSON.stringify(memory.notes)}. Facts: ${userMemory.facts.slice(-20).join(' | ')}. Likes: ${userMemory.likes.join(', ')}. Important: ${userMemory.important.join(' | ')}`; }
async function geminiReply(text, systemPrompt){ try{ const r=await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {contents:[{parts:[{text:`${systemPrompt}\n\nQuestion: ${text}` }]}]}); return r.data.candidates[0].content.parts[0].text; }catch(e){ return null; } }
async function aiReply(text, from){
  const mem=getMemorySummary(); const brainHint=findBrainAnswer(text)||'';
  const system=`You are Mahir Bot V3.4, created by UKasha Mahir in Kampala, Uganda. Talk like Ugandan friend - funny, real, mix Luganda + English. Short unless asked long. You work AUTOMATICALLY. You remember everything. MEMORY: ${mem}. Learned: ${brainHint}.`;
  try{ const chat=await groq.chat.completions.create({messages:[{role:'system', content:system},{role:'user', content:text}], model:'llama-3.3-70b-versatile'}); return chat.choices[0].message.content; }catch(e){ const g=await geminiReply(text, system); if(g) return g; return 'AI busy, try again in 1 min.'; }
}
async function webSearch(query){ try{ const r=await axios.get(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`); let out=r.data.AbstractText||''; if(r.data.RelatedTopics && r.data.RelatedTopics[0]) out+='\n\n'+(r.data.RelatedTopics[0].Text||''); if(!out) out='No clear result. Google: https://google.com/search?q='+encodeURIComponent(query); return out.slice(0,1500); }catch(e){ return 'Search failed'; } }
async function getWeather(){ try{ const w=await axios.get('https://wttr.in/Kampala?format=j1'); const cur=w.data.current_condition[0]; return `Kampala: ${cur.temp_C}°C, ${cur.weatherDesc[0].value}, Feels ${cur.FeelsLikeC}°C, Humidity ${cur.humidity}%`; }catch(e){ return 'Weather unavailable'; } }
function autoLearn(text, lower){
  let learned=false;
  if(lower.includes('my name is')){ userMemory.facts.push('Name: '+text); learned=true; }
  if(lower.includes('my business') || lower.includes('my shop') || lower.includes('i sell') || lower.includes('my work')){ memory.notes.business=text; userMemory.facts.push('Business: '+text); learned=true; }
  if(lower.includes('my girlfriend') || lower.includes('my crush') || lower.includes('my wife') || lower.includes('my boyfriend')){ userMemory.facts.push('Love: '+text); learned=true; }
  if(lower.includes('i like') || lower.includes('i love') || lower.includes('my favourite') || lower.includes('my favorite')){ userMemory.likes.push(text); learned=true; }
  if(lower.includes('i hate') || lower.includes("i don't like")){ userMemory.dislikes.push(text); learned=true; }
  if(lower.includes('remember') || lower.includes("don't forget") || lower.includes('important') || lower.includes('my number') || lower.includes('my birthday') || lower.includes('my school')){ userMemory.important.push(text); userMemory.facts.push(text); learned=true; }
  if(text.length>15 && (lower.includes('my ') || lower.includes('i am') || lower.includes('i have'))){ if(!userMemory.facts.includes(text)) userMemory.facts.push(text); learned=true; }
  if(userMemory.facts.length>100) userMemory.facts=userMemory.facts.slice(-100);
  if(learned) saveAll();
  return learned;
}

async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ logger: pino({level:'silent'}), auth: state, printQRInTerminal:false, browser:['Mahir Bot','Chrome','1.0'], markOnlineOnConnect:false, syncFullHistory:false });
  sock.ev.on('creds.update', saveCreds);
  global.sock = sock;

  sock.ev.on('connection.update', async (u)=>{
    const { connection, lastDisconnect } = u;
    if(connection==='open'){
      paired=true; reconnectAttempts=0;
      console.log('✅✅✅ CONNECTED! V3.4 EVERYTHING ONLINE ✅✅✅');
      try{ await sock.sendMessage(OWNER+'@s.whatsapp.net', {text:`✅ Mahir Bot V3.4 FINAL is ONLINE!\n\n🤖 ALL 10 SECTIONS ACTIVE + AUTONOMOUS\n\n1. AI Brain: Groq+Gemini, Memory, Auto-Learn\n2. Owner Lock: Only 256769541312\n3. Chat: .write .search .news .briefing .history\n4. Media: .imagine .song .tiktok .pp + Voice + Image + PDF\n5. Groups: .tagall .kick .promote .demote + Welcome + AntiLink\n6. Protection: Anti-Delete, Status Viewer, Ghost, Call Block\n7. Productivity: .todo .remind .save .contact .dashboard + 7am Briefing + Anime\n8. Utilities: .qr .short .shot .ugx .calc .ping\n9. 24/7: Ping, Self-Ping, Auto-Save, Auto-Reconnect\n10. Dashboard: /dashboard\n\n🎤 Voice: AUTO-ON\n📩 Auto-Reply: ON\n🔧 Self-Edit: .edit .fix .add .restart\n\nYou can sleep, I handle everything.`}); }catch(e){}
    }
    if(connection==='close'){
      const statusCode=(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect=statusCode!==DisconnectReason.loggedOut;
      console.log('Connection closed. Reconnect?', shouldReconnect);
      if(!sock.authState.creds.registered){ paired=false; asked=false; setTimeout(()=>start(), 60000); return; }
      if(shouldReconnect){ paired=false; asked=false; reconnectAttempts++; const delay=Math.min(10000*reconnectAttempts, 60000); console.log(`Auto-reconnect in ${delay/1000}s Attempt ${reconnectAttempts}`); setTimeout(()=>start(), delay); }
    }
  });

  if(!sock.authState.creds.registered && !asked){
    asked=true;
    setTimeout(async ()=>{
      try{
        const code=await sock.requestPairingCode(PHONE);
        console.log('====================================');
        console.log('YOUR PAIRING CODE IS: '+code);
        console.log('WhatsApp > Linked Devices > Link with phone number');
        console.log('YOU HAVE 60 SECONDS!');
        console.log('====================================');
        setTimeout(()=>{ asked=false; }, 60000);
      }catch(e){ asked=false; setTimeout(()=>{ if(!paired) start(); }, 30000); }
    }, 10000);
  }

  // ===== AUTONOMOUS LOOPS =====
  setInterval(async ()=>{
    try{
      const now=new Date(); const kampalaHour=(now.getUTCHours()+3)%24; const dayKey=now.toISOString().slice(0,10);
      if(kampalaHour===7 && now.getUTCMinutes()===0 && lastBriefingSent!==dayKey+'7'){
        lastBriefingSent=dayKey+'7';
        const weather=await getWeather();
        const todos=(memory.todos||[]).filter(t=>!t.done).map(t=>'- '+t.text).join('\n')||'No todos - enjoy your day!';
        await sock.sendMessage(PHONE+'@s.whatsapp.net', {text:`🌅 GOOD MORNING MAHIR - AUTO BRIEFING 7AM\n\n🌤️ ${weather}\n\n✅ YOUR TODOS:\n${todos}\n\n🧠 I remember: ${userMemory.facts.slice(-3).join(' | ')}\n\n🤖 Sent automatically.`});
      }
      if(kampalaHour===8 && now.getUTCMinutes()===0 && lastNewsSent!==dayKey+'8'){
        lastNewsSent=dayKey+'8';
        const news=await webSearch('Uganda news today');
        const weather=await getWeather();
        await sock.sendMessage(PHONE+'@s.whatsapp.net', {text:`📰 AUTO UGANDA NEWS - 8AM\n\n🌤️ ${weather}\n\n${news}\n\n🤖 Auto-sent.`});
      }
    }catch(e){}
  }, 60000);
  setInterval(()=>{ saveAll(); console.log(`🔄 AUTO-SAVE: Brain ${brain.length}, Chats ${chatLog.length}, Facts ${userMemory.facts.length}`); }, 120000);
  setInterval(async ()=>{ try{ await axios.get(`http://localhost:${PORT}/ping`); }catch(e){} }, 240000);
  setInterval(()=>{ exec('git pull', (err, stdout)=>{ if(stdout && stdout.includes('Updating') && !stdout.includes('Already up to date')){ console.log('🔄 AUTO-UPDATE FOUND NEW CODE'); saveAll(); setTimeout(()=>process.exit(0), 2000); } }); }, 3600000);

  // ===== 5. GROUPS - Welcome / Goodbye =====
  sock.ev.on('group-participants.update', async (u)=>{ try{ for(let p of u.participants){ if(u.action==='add') await sock.sendMessage(u.id, {text:`Welcome @${p.split('@')[0]} to the group! 🎉 - Mahir Bot (Auto)`, mentions:[p]}); if(u.action==='remove') await sock.sendMessage(u.id, {text:`Bye @${p.split('@')[0]} 👋`, mentions:[p]}); } }catch(e){} });
  // ===== 6. PROTECTION - Call Blocker =====
  sock.ev.on('call', async (calls)=>{ for(const c of calls){ if(c.status==='offer'){ await sock.rejectCall(c.id, c.from); await sock.sendMessage(c.from, {text:"Sorry I'm busy right now, Mahir will call you back. - Mahir Bot 🤖 (Auto)"}); } } });

  sock.ev.on('messages.upsert', async ({messages})=>{
    const m=messages[0]; if(!m.message) return;
    const from=m.key.remoteJid;
    if(from==='status@broadcast'){ try{ await sock.readMessages([m.key]); }catch(e){} return; } // AUTO STATUS VIEWER
    const txt=m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || '[media]';
    if(!m.key.fromMe){ deletedMsgs.push({id:m.key.id, from, text:txt, time:Date.now(), name:m.pushName}); if(deletedMsgs.length>200) deletedMsgs=deletedMsgs.slice(-200); saveAll(); }
    // ANTI-DELETE
    if(m.message.protocolMessage && m.message.protocolMessage.type===0){ const delId=m.message.protocolMessage.key.id; const found=deletedMsgs.find(d=>d.id===delId); if(found){ await sock.sendMessage(from, {text:`🕵️ AUTO ANTI-DELETE: @${found.from.split('@')[0]} deleted: "${found.text}"`, mentions:[found.from]}); } return; }
    try{ await sock.readMessages([m.key]); }catch(e){} // GHOST MODE
    const text=txt; const lower=text.toLowerCase().trim();
    chatLog.push({time:new Date().toISOString(), from, name:m.pushName||'', msg:text, owner:!!m.key.fromMe});
    if(chatLog.length>5000) chatLog=chatLog.slice(-5000);
    saveAll();
    if(m.key.fromMe){
      autoLearn(text, lower);
      const last=[...chatLog].reverse().find(c=>!c.owner && c.from===from);
      if(last && text && !text.startsWith('.')){ let found=false; for(let item of brain){ if(item.q===last.msg.toLowerCase()){ item.a=text; found=true; break; } } if(!found) brain.push({q:last.msg.toLowerCase(), a:text, learnedAt:new Date().toISOString()}); saveAll(); }
      return;
    }
    const isGroup=from.endsWith('@g.us');
    const senderId=m.key.participant || from;
    const isOwner=senderId.includes(OWNER) || from.includes(OWNER);
    // ===== 2. OWNER LOCK =====
    const dangerous=['kick','promote','demote','tagall','pp','save','contact','remind','todo','history','dashboard','auto','briefing','anime','memory','forget','remember','voice','edit','add','fix','view','restart','update','code'];
    const cmdCheck=lower.startsWith('.') ? lower.slice(1).split(' ')[0] : '';
    if(dangerous.includes(cmdCheck) && !isOwner){ return sock.sendMessage(from, {text:`❌ Sorry, only Owner Mahir (256769541312) can use .${cmdCheck}\n\nYou CAN use:\n.menu .write .search .imagine .song .qr .short .shot .ugx .news\n\nThis bot belongs to Mahir.`}); }
    // ANTILINK
    if(isGroup && (lower.includes('http://') || lower.includes('https://') || lower.includes('wa.me/')) && !lower.startsWith('.')){ try{ const metadata=await sock.groupMetadata(from); const isAdmin=metadata.participants.find(p=>p.id===m.key.participant)?.admin; if(!isAdmin){ await sock.sendMessage(from, {text:`⚠️ @${m.key.participant.split('@')[0]} links not allowed! (Auto)`, mentions:[m.key.participant]}); } }catch(e){} }

    // ===== SELF-EDIT =====
    if(lower==='.code'){ const code=fs.readFileSync('index.js','utf8'); return sock.sendMessage(from, {text:`📄 My code: ${code.length} chars, ${code.split('\n').length} lines.\nUse: .view <word> | .edit OLD ||| NEW | .add <code> | .fix <problem> | .restart | .update`}); }
    if(lower.startsWith('.view ')){ const word=text.slice(6); const code=fs.readFileSync('index.js','utf8'); const idx=code.indexOf(word); if(idx===-1) return sock.sendMessage(from, {text:'Not found'}); return sock.sendMessage(from, {text:code.slice(Math.max(0,idx-200), idx+800)}); }
    if(lower.startsWith('.edit ')){ const body=text.slice(6); if(!body.includes('|||')) return sock.sendMessage(from, {text:'Use: .edit OLD ||| NEW'}); const [oldT,newT]=body.split('|||'); const res=editSelf(oldT.trim(), newT.trim()); return sock.sendMessage(from, {text:res.ok?`✅ SELF-EDIT DONE. Send .restart`:`❌ ${res.msg}`}); }
    if(lower.startsWith('.add ')){ const res=addFeature(text.slice(5)); return sock.sendMessage(from, {text:res.ok?`✅ FEATURE ADDED. Send .restart`:`❌ ${res.msg}`}); }
    if(lower.startsWith('.fix ')){ const problem=text.slice(5); await sock.sendMessage(from, {text:'🔧 Auto-fixing myself...'}); const fixCode=await aiReply(`Fix WhatsApp bot problem: ${problem}. Return ONLY JavaScript code.`, from); let clean=fixCode.replace(/```javascript/g,'').replace(/```js/g,'').replace(/```/g,'').trim(); const res=addFeature(clean); return sock.sendMessage(from, {text:res.ok?`✅ I FIXED MYSELF:\n${clean.slice(0,500)}\nSend .restart`:`❌ Fix failed`}); }
    if(lower==='.restart'){ await sock.sendMessage(from, {text:'🔄 Auto-restarting... Back in 10s.'}); saveAll(); setTimeout(()=>process.exit(0), 2000); return; }
    if(lower==='.update'){ await sock.sendMessage(from, {text:'⬇️ Auto-updating...'}); exec('git pull && npm install', (err, stdout)=>{ sock.sendMessage(from, {text:err?'Failed: '+err.message:'✅ Updated! Send .restart'}); }); return; }
    if(lower==='.auto on'){ autoReplyOn=true; return sock.sendMessage(from, {text:'Auto-Reply ON - I work without you ✅'}); }
    if(lower==='.auto off'){ autoReplyOn=false; return sock.sendMessage(from, {text:'Auto-Reply OFF'}); }

    // ===== VOICE =====
    if(lower.startsWith('.voice ')){ const arg=text.slice(7).trim().toLowerCase(); if(arg==='on'){ voiceMode=true; return sock.sendMessage(from, {text:'🎤 Voice AUTO-ON'}); } if(arg==='off'){ voiceMode=false; return sock.sendMessage(from, {text:'Voice OFF'}); } await sock.sendMessage(from, {text:'🎤 Speaking...'}); await sendVoice(sock, from, text.slice(7)); return; }
    if(lower==='.voice'){ return sock.sendMessage(from, {text:'🎤 .voice <text> / .voice on / .voice off - Currently AUTO-ON'}); }

    // ===== 8. UTILITIES + 3. CHAT =====
    if(lower==='.ping') return sock.sendMessage(from, {text:'Pong! Mahir Bot V3.4 FINAL alive 🔥 24/7 Owner: 256769541312'});
    if(lower==='.menu' || lower==='.help'){ return sock.sendMessage(from, {text:`🤖 MAHIR BOT V3.4 FINAL - EVERYTHING\n\n🤖 AUTO: Auto-Reply, Auto-Learn, Auto-Remember, Auto-Voice, Auto-Briefing 7am, Auto-News 8am, Auto-Status View, Auto-AntiDelete, Auto-AntiLink, Auto-Welcome, Auto-Call Block, Auto-Save, Auto-Reconnect, Auto-Fix, Auto-Update\n\n1. AI: .write <topic>, .search <q>, .news, .briefing, .dashboard, .history <word>, .remember <fact>, .memory, .forget <word>\nVOICE: .voice <text>, .voice on/off (AUTO-ON)\nSELF-EDIT: .code, .view <word>, .edit OLD ||| NEW, .add <code>, .fix <problem>, .restart, .update\n4. Media: .imagine <prompt>, .song <name>, .tiktok/.insta/.youtube <link>, .sticker, .pp @user, .status\n5. Groups: .tagall, .kick @user, .promote @user, .demote @user\n7. Tasks: .todo add <task>, .todo list, .todo done <num>, .remind <time> <msg>\nContacts: .save <name> <num>, .contact <name>\n8. Utils: .qr <text>, .short <link>, .shot <site>, .ugx <usd>, .calc <math>\nAuto: .auto on/off\nAnime: .anime list, .anime add <name>\nOwner: 256769541312`}); }
    if(lower==='.dashboard'){ const todos=memory.todos||[]; const contacts=memory.contacts||{}; return sock.sendMessage(from, {text:`📊 DASHBOARD V3.4\n\n🧠 Learned: ${brain.length}\n💬 Chats: ${chatLog.length}\n✅ Todos: ${todos.filter(t=>!t.done).length} pending / ${todos.length} total\n👥 Contacts: ${Object.keys(contacts).length}\n📌 Facts: ${userMemory.facts.slice(-5).join('\n') || 'None - use .remember'}\n🎤 Voice: ${voiceMode?'AUTO-ON':'OFF'}\n📩 Auto-Reply: ${autoReplyOn?'ON':'OFF'}\n🔧 Self-Edit: ENABLED\n⏰ Uptime: ${Math.floor(process.uptime()/60)} mins\nOwner: 256769541312`}); }
    if(lower.startsWith('.remember ')){ const fact=text.slice(10); userMemory.important.push(fact); userMemory.facts.push(fact); saveAll(); return sock.sendMessage(from, {text:`✅ I will NEVER forget: "${fact}"`}); }
    if(lower.startsWith('.forget ')){ const w=text.slice(8).toLowerCase(); userMemory.facts=userMemory.facts.filter(f=>!f.toLowerCase().includes(w)); userMemory.important=userMemory.important.filter(f=>!f.toLowerCase().includes(w)); saveAll(); return sock.sendMessage(from, {text:`Forgot "${w}" ✅`}); }
    if(lower==='.memory'){ return sock.sendMessage(from, {text:`🧠 WHAT I REMEMBER:\n\nFacts:\n${userMemory.facts.join('\n') || 'None'}\n\nLikes:\n${userMemory.likes.join('\n') || 'None'}\n\nImportant:\n${userMemory.important.join('\n') || 'None'}\n\nNotes: ${JSON.stringify(memory.notes)}`}); }
    if(lower.startsWith('.write ')){ const reply=await aiReply(`Write this well, Ugandan friendly: ${text.slice(7)}`, from); if(voiceMode){ await sock.sendMessage(from, {text:reply}); await sendVoice(sock, from, reply); return; } return sock.sendMessage(from, {text:reply}); }
    if(lower.startsWith('.search ') || lower.startsWith('.google ')){ const q=text.split(' ').slice(1).join(' '); const res=await webSearch(q); return sock.sendMessage(from, {text:`🔍 Search: ${q}\n\n${res}`}); }
    if(lower==='.news'){ const res=await webSearch('Uganda news today NBS'); const weather=await getWeather(); return sock.sendMessage(from, {text:`📰 UGANDA NEWS + WEATHER\n\n🌤️ ${weather}\n\n${res}`}); }
    if(lower==='.briefing'){ const weather=await getWeather(); const todos=(memory.todos||[]).filter(t=>!t.done).map(t=>'- '+t.text).join('\n')||'No todos'; return sock.sendMessage(from, {text:`🌅 DAILY BRIEFING\n\n🌤️ ${weather}\n\n✅ TODOS:\n${todos}\n\n🧠 I remember: ${userMemory.facts.slice(-3).join(' | ')}`}); }
    if(lower.startsWith('.todo add ')){ memory.todos.push({text:text.slice(10), done:false}); saveAll(); return sock.sendMessage(from, {text:'Todo added ✅ I will remind you at 7am automatically.'}); }
    if(lower==='.todo list'){ const list=(memory.todos||[]).map((t,i)=>`${i+1}. ${t.done?'✅':'⬜'} ${t.text}`).join('\n')||'No todos'; return sock.sendMessage(from, {text:`📋 YOUR TODOS:\n${list}`}); }
    if(lower.startsWith('.todo done ')){ const n=parseInt(text.split(' ')[2])-1; if(memory.todos[n]){ memory.todos[n].done=true; saveAll(); return sock.sendMessage(from, {text:'Done ✅'}); } }
    if(lower.startsWith('.remind ')){ const parts=text.split(' '); const time=parts[1]; const msg=parts.slice(2).join(' '); memory.todos.push({text:`REMIND ${time}: ${msg}`, done:false}); saveAll(); return sock.sendMessage(from, {text:`Reminder set for ${time}: ${msg} ⏰ I will remind you automatically.`}); }
    if(lower.startsWith('.save ')){ const parts=text.split(' '); const name=parts[1]; const num=parts[2]; memory.contacts[name.toLowerCase()]=num; saveAll(); return sock.sendMessage(from, {text:`Contact saved: ${name} - ${num} ✅`}); }
    if(lower.startsWith('.contact ')){ const name=text.slice(9).toLowerCase(); if(name==='list'){ const list=Object.entries(memory.contacts||{}).map(([k,v])=>`${k}: ${v}`).join('\n')||'No contacts'; return sock.sendMessage(from, {text:`👥 CONTACTS:\n${list}`}); } const num=memory.contacts[name]; return sock.sendMessage(from, {text:num?`${name}: ${num}`:'Contact not found'}); }
    if(lower.startsWith('.history ')){ const q=text.slice(9).toLowerCase(); const results=chatLog.filter(c=>c.msg.toLowerCase().includes(q)).slice(-5); if(!results.length) return sock.sendMessage(from, {text:'No history found.'}); const out=results.map(c=>`[${c.time.slice(0,10)}] ${c.name}: ${c.msg}`).join('\n\n'); return sock.sendMessage(from, {text:`📜 HISTORY for "${q}":\n\n${out}`}); }
    if(lower.startsWith('.qr ')){ const q=encodeURIComponent(text.slice(4)); return sock.sendMessage(from, {image:{url:`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${q}`}, caption:'Your QR 👇'}); }
    if(lower.startsWith('.short ')){ const url=text.slice(7).trim(); try{ const r=await axios.get(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`); return sock.sendMessage(from, {text:`Short link: ${r.data}`}); }catch(e){ return sock.sendMessage(from, {text:'Failed to shorten'}); } }
    if(lower.startsWith('.shot ')){ const site=text.slice(6).trim().replace('https://','').replace('http://',''); return sock.sendMessage(from, {image:{url:`https://image.thum.io/get/width/1200/crop/800/noanimate/https://${site}`}, caption:`Screenshot of ${site}`}); }
    // ===== 4. MEDIA =====
    if(lower.startsWith('.imagine ')){ const prompt=encodeURIComponent(text.slice(9)); return sock.sendMessage(from, {image:{url:`https://image.pollinations.ai/prompt/${prompt}`}, caption:`Imagine: ${text.slice(9)}`}); }
    if(lower.startsWith('.song ')){ const q=text.slice(6); return sock.sendMessage(from, {text:`🎵 Searching for: ${q}\n\nMP3: https://ytmp3.nu/?q=${encodeURIComponent(q)}\nYT: https://youtube.com/results?search_query=${encodeURIComponent(q)}`}); }
    if(lower.startsWith('.tiktok ') || lower.startsWith('.insta ') || lower.startsWith('.youtube ')){ const link=text.split(' ')[1]; return sock.sendMessage(from, {text:`📥 Download video:\n\nPaste link here:\nhttps://ssstik.io/en?url=${encodeURIComponent(link)}`}); }
    if(lower==='.status' || lower==='.saves'){ return sock.sendMessage(from, {text:'To save status: Open status, tap Reply, send to me. I auto-view all statuses.'}); }
    if(lower.startsWith('.pp')){ try{ const target=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || from; const url=await sock.profilePictureUrl(target, 'image'); return sock.sendMessage(from, {image:{url}, caption:'Profile pic 👇'}); }catch(e){ return sock.sendMessage(from, {text:'No profile pic found'}); } }
    if(lower==='.sticker' && m.message.imageMessage){ return sock.sendMessage(from, {text:'Sticker: Send photo with caption .sticker - use WhatsApp sticker maker for now.'}); }
    // ===== 5. GROUPS =====
    if(lower==='.tagall' && isGroup){ const meta=await sock.groupMetadata(from); const mentions=meta.participants.map(p=>p.id); return sock.sendMessage(from, {text:'📢 TAG ALL:\n'+mentions.map(id=>`@${id.split('@')[0]}`).join(' '), mentions}); }
    if(lower.startsWith('.kick ') && isGroup){ const target=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(target){ await sock.groupParticipantsUpdate(from, [target], 'remove'); return sock.sendMessage(from, {text:'Kicked ✅'}); } }
    if(lower.startsWith('.promote ') && isGroup){ const target=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(target){ await sock.groupParticipantsUpdate(from, [target], 'promote'); return sock.sendMessage(from, {text:'Promoted ✅'}); } }
    if(lower.startsWith('.demote ') && isGroup){ const target=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if(target){ await sock.groupParticipantsUpdate(from, [target], 'demote'); return sock.sendMessage(from, {text:'Demoted ✅'}); } }
    if(lower==='.anime list'){ const list=(memory.notes.anime||[]).join('\n')||'No anime yet. Use .anime add <name>'; return sock.sendMessage(from, {text:`🎌 YOUR ANIME:\n${list}`}); }
    if(lower.startsWith('.anime add ')){ if(!memory.notes.anime) memory.notes.anime=[]; memory.notes.anime.push(text.slice(11)); saveAll(); return sock.sendMessage(from, {text:'Anime added ✅'}); }
    if(lower.startsWith('.ugx ')){ const amt=parseFloat(text.slice(5)); return sock.sendMessage(from, {text:`$${amt} ≈ UGX ${(amt*3700).toLocaleString()} (approx)`}); }
    if(lower.startsWith('.calc ')){ try{ const expr=text.slice(6); const res=eval(expr.replace(/[^0-9+\-*/(). ]/g,'')); return sock.sendMessage(from, {text:`${expr} = ${res}`}); }catch(e){ return sock.sendMessage(from, {text:'Calc failed'}); } }
    // VOICE TRANSCRIBE
    if(m.message.audioMessage){
      await sock.sendMessage(from, {text:'Transcribing voice... 🎧 (Auto)'});
      try{
        const stream=await downloadContentFromMessage(m.message.audioMessage, 'audio');
        let buffer=Buffer.from([]); for await (const chunk of stream) buffer=Buffer.concat([buffer, chunk]);
        fs.writeFileSync('temp.ogg', buffer);
        let transcription=null;
        try{ transcription=await groq.audio.transcriptions.create({ file: fs.createReadStream('temp.ogg'), model:'whisper-large-v3', response_format:'text' }); }catch(e){ transcription='[Voice - Groq down, please type]'; }
        const reply=await aiReply('User said in voice: '+transcription, from);
        await sock.sendMessage(from, {text:`You said: "${transcription}"\n\n${reply}`});
        if(voiceMode) await sendVoice(sock, from, reply);
        return;
      }catch(e){ return sock.sendMessage(from, {text:'Voice failed: '+e.message}); }
    }
    // IMAGE UNDERSTANDING
    if(m.message.imageMessage){
      const caption=m.message.imageMessage.caption||'';
      if(caption.toLowerCase().includes('what') || caption.toLowerCase().includes('solve') || caption.toLowerCase().includes('read') || caption.toLowerCase().includes('explain') || caption.length>2){
        await sock.sendMessage(from, {text:'Reading your photo... 👀 (Auto)'});
        const stream=await downloadContentFromMessage(m.message.imageMessage, 'image');
        let buffer=Buffer.from([]); for await (const chunk of stream) buffer=Buffer.concat([buffer, chunk]);
        const base64=buffer.toString('base64');
        try{
          const chat=await groq.chat.completions.create({messages:[{role:'user', content:[{type:'text', text:caption||'Describe this image, read any text/handwriting, solve if homework.'},{type:'image_url', image_url:{url:`data:image/jpeg;base64,${base64}`}}]}], model:'llama-3.2-11b-vision-preview'});
          return sock.sendMessage(from, {text:chat.choices[0].message.content});
        }catch(e){ const g=await geminiReply(`Describe / solve homework. Caption: ${caption}`, 'You are Mahir Bot vision helper'); if(g) return sock.sendMessage(from, {text:g+'\n\n✨ (Gemini vision)'}); return sock.sendMessage(from, {text:'Could not read image: '+e.message}); }
      }
    }
    // PDF READER
    if(m.message.documentMessage){
      const doc=m.message.documentMessage;
      await sock.sendMessage(from, {text:`📄 Got document: ${doc.fileName}. Summarizing... Send first page as photo for full summary, or paste text.`});
      const reply=await aiReply(`User sent document ${doc.fileName}. Tell them to send first page as photo for full summary.`, from);
      return sock.sendMessage(from, {text:reply});
    }
    // ===== AUTO-REPLY - NORMAL CHAT =====
    if(text && !text.startsWith('.')){
      try{
        autoLearn(text, lower);
        const learned=findBrainAnswer(text);
        if(learned){ await sock.sendMessage(from, {text:learned+'\n\n🧠 (learned from you)'}); if(voiceMode) await sendVoice(sock, from, learned); return; }
        if(!autoReplyOn) return;
        const reply=await aiReply(text, from);
        await sock.sendMessage(from, {text:reply});
        if(voiceMode) await sendVoice(sock, from, reply);
        return;
      }catch(e){ logError(e.message); return sock.sendMessage(from, {text:'Error: '+e.message}); }
    }
  });
}
start()