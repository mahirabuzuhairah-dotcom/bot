const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const express = require('express')
const { exec } = require('child_process')
const DATA = fs.existsSync('/data') ? '/data' : '.'
const OWNER = '256769541312'
let offline = false
let antilinkGroups = new Set(JSON.parse(fs.existsSync(DATA+'/antilink.json') ? fs.readFileSync(DATA+'/antilink.json') : '[]'))
const app = express()
app.get('/', (req,res)=>res.send('Mahir Bot ALIVE'))
app.get('/ping', (req,res)=>res.send('pong'))
app.listen(process.env.PORT || 3000, ()=>console.log('Ping server on'))
function askPython(msg){
  return new Promise(res=>{
    exec(`python bot.py "${msg.replace(/"/g,'\\"')}"`, (e, stdout)=>res(stdout.trim() || "Error"))
  })
}
function saveInbox(from, text){
  let arr = []
  try{ arr = JSON.parse(fs.readFileSync(DATA+'/inbox.json')) }catch{}
  arr.push({from, text, time: new Date().toISOString()})
  fs.writeFileSync(DATA+'/inbox.json', JSON.stringify(arr, null, 2))
}
async function start(){
  const { state, saveCreds } = await useMultiFileAuthState(DATA+'/auth')
  const sock = makeWASocket({ logger: pino({level:'silent'}), printQRInTerminal: true, auth: state, markOnlineOnConnect: false })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('call', async (calls)=>{
    for(let c of calls){
      if(offline || c.isGroup) continue
      await sock.rejectCall(c.id, c.from)
      await sock.sendMessage(c.from, {text: "Mahir is busy / offline. Leave a message, he will call back. - Mahir Bot"})
    }
  })
  sock.ev.on('group-participants.update', async (u)=>{
    if(u.action === 'add'){
      for(let p of u.participants){
        await sock.sendMessage(u.id, {text: `Welcome @${p.split('@')[0]} to the group!`, mentions:[p]})
      }
    }
  })
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0]
    if(!m.message || m.key.fromMe) return
    const jid = m.key.remoteJid
    const sender = m.key.participant || m.key.remoteJid
    const senderNum = sender.split('@')[0]
    const isOwner = senderNum === OWNER
    const isGroup = jid.endsWith('@g.us')
    if(jid === 'status@broadcast'){ await sock.readMessages([m.key]); return }
    if(isGroup && antilinkGroups.has(jid) && !isOwner){
      let txt = m.message.conversation || m.message.extendedTextMessage?.text || ""
      if(txt.includes('http') || txt.includes('www.')){
        await sock.sendMessage(jid, {delete: m.key})
        await sock.sendMessage(jid, {text: `Link not allowed @${senderNum}`, mentions:[sender]})
      }
    }
    let text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || ""
    if(isOwner){
      if(text === '.offline'){ offline=true; await sock.sendMessage(jid,{text:'You are now OFFLINE. I am secretary.'}); return }
      if(text === '.online'){ offline=false; await sock.sendMessage(jid,{text:'You are ONLINE.'}); return }
      if(text === '.inbox'){
        let arr=[]; try{arr=JSON.parse(fs.readFileSync(DATA+'/inbox.json'))}catch{}
        let out = arr.slice(-20).map(x=>`From ${x.from}: ${x.text}`).join('\n\n') || "Inbox empty"
        await sock.sendMessage(jid,{text: out}); return
      }
      if(text === '.tagall' && isGroup){
        const meta = await sock.groupMetadata(jid)
        const mentions = meta.participants.map(p=>p.id)
        await sock.sendMessage(jid,{text: mentions.map(x=>'@'+x.split('@')[0]).join(' '), mentions}); return
      }
      if(text.startsWith('.kick ') && isGroup){
        let num = text.split(' ')[1].replace(/[^0-9]/g,'')+'@s.whatsapp.net'
        await sock.groupParticipantsUpdate(jid,[num],'remove'); return
      }
      if(text.startsWith('.promote ') && isGroup){
        let num = text.split(' ')[1].replace(/[^0-9]/g,'')+'@s.whatsapp.net'
        await sock.groupParticipantsUpdate(jid,[num],'promote'); return
      }
      if(text === '.antilink on' && isGroup){ antilinkGroups.add(jid); fs.writeFileSync(DATA+'/antilink.json', JSON.stringify([...antilinkGroups])); await sock.sendMessage(jid,{text:'Antilink ON'}); return }
      if(text === '.antilink off' && isGroup){ antilinkGroups.delete(jid); fs.writeFileSync(DATA+'/antilink.json', JSON.stringify([...antilinkGroups])); await sock.sendMessage(jid,{text:'Antilink OFF'}); return }
      if(text.startsWith('.pp ')){
        let num = text.split(' ')[1].replace(/[^0-9]/g,'')+'@s.whatsapp.net'
        try{ let url = await sock.profilePictureUrl(num); await sock.sendMessage(jid,{image:{url}, caption:'Profile pic'}) }catch{ await sock.sendMessage(jid,{text:'No pp'}) }
        return
      }
    }
    if(offline && !isOwner){
      if(m.message.audioMessage){
        let buf = await downloadMediaMessage(m, 'buffer', {})
        fs.writeFileSync('/tmp/voice.ogg', buf)
        let transcribed = await askPython(`.transcribe /tmp/voice.ogg`)
        saveInbox(senderNum, '[VOICE] '+transcribed)
        await sock.sendMessage(jid,{text:'Voice note transcribed for Mahir.'})
        return
      }
      if(m.message.imageMessage){
        let buf = await downloadMediaMessage(m, 'buffer', {})
        fs.writeFileSync('/tmp/img.jpg', buf)
        let desc = await askPython(`.vision /tmp/img.jpg Describe this image for Mahir`)
        saveInbox(senderNum, '[IMAGE] '+desc)
        await sock.sendMessage(jid,{text:'Image received, I described it for Mahir.'})
        return
      }
      if(m.message.documentMessage){
        let buf = await downloadMediaMessage(m, 'buffer', {})
        fs.writeFileSync('/tmp/doc.pdf', buf)
        let summ = await askPython(`.pdf /tmp/doc.pdf`)
        saveInbox(senderNum, '[PDF] '+summ)
        await sock.sendMessage(jid,{text:'PDF received and summarized.'})
        return
      }
      if(text){ saveInbox(senderNum, text); await sock.sendMessage(jid,{text:'Mahir is offline. I saved your message. He will reply soon.'}); return }
    }
    if(text.startsWith('.')){
      let reply = await askPython(text)
      if(reply.startsWith('IMAGE:')){
        let url = reply.split('\n')[0].replace('IMAGE:','')
        await sock.sendMessage(jid,{image:{url}, caption: reply.split('\n').slice(1).join('\n')})
      } else if(reply.startsWith('AUDIO:')){
        let p = reply.split('\n')[0].replace('AUDIO:','')
        await sock.sendMessage(jid,{audio:{url: p}, mimetype:'audio/mp4'})
      } else if(reply.startsWith('VIDEO_DL:')){
        await sock.sendMessage(jid,{text:'Downloading video...\nLink: '+reply.replace('VIDEO_DL:','')})
      } else {
        await sock.sendMessage(jid,{text: reply})
      }
    }
  })
  sock.ev.on('connection.update', (u)=>{
    if(u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) start()
  })
}
start()