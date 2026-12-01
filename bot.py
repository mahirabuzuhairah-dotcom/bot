import os, json, sys, requests, re, subprocess, datetime
GROQ_KEY = os.environ.get("GROQ_API_KEY", "")
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")
DATA = "/data" if os.path.exists("/data") else "."
def load(name, default):
    try: return json.load(open(f"{DATA}/{name}"))
    except: return default
def save(name, data):
    json.dump(data, open(f"{DATA}/{name}", "w"), indent=2)
def groq_chat(prompt, system="You are Mahir Bot, a smart personal assistant for UKasha Mahir in Kampala, Uganda. You speak English + Luganda mix, funny, short, helpful. You are his secretary."):
    if not GROQ_KEY: return "Add GROQ_API_KEY in Render Env."
    r = requests.post("https://api.groq.com/openai/v1/chat/completions", headers={"Authorization": f"Bearer {GROQ_KEY}"}, json={"model": "llama-3.3-70b-versatile", "messages": [{"role":"system","content": system},{"role":"user","content": prompt}]}, timeout=30)
    try: return r.json()["choices"][0]["message"]["content"]
    except: return "Groq error: " + r.text[:200]
def gemini_vision(image_path, prompt="Describe this image in detail, read any text in it."):
    if not GEMINI_KEY: return "Add GEMINI_API_KEY in Render Env."
    import base64
    b64 = base64.b64encode(open(image_path,"rb").read()).decode()
    r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={GEMINI_KEY}", json={"contents":[{"parts":[{"text": prompt},{"inline_data":{"mime_type":"image/jpeg","data": b64}}]}]}, timeout=60)
    try: return r.json()["candidates"][0]["content"]["parts"][0]["text"]
    except: return "Gemini error: " + r.text[:300]
def groq_transcribe(path):
    if not GROQ_KEY: return "No Groq key"
    with open(path,"rb") as f:
        r = requests.post("https://api.groq.com/openai/v1/audio/transcriptions", headers={"Authorization": f"Bearer {GROQ_KEY}"}, files={"file": f}, data={"model":"whisper-large-v3"}, timeout=60)
    try: return r.json()["text"]
    except: return "Transcribe error: " + r.text[:200]
def handle(msg, sender=""):
    m = msg.strip(); low = m.lower()
    if low.startswith(".ai ") or low.startswith(".ask "): return groq_chat(m[4:])
    if low.startswith(".chat "): return groq_chat(m[6:])
    if low.startswith(".voice "):
        from gtts import gTTS
        gTTS(m[7:], lang='en').save(f"{DATA}/voice.mp3")
        return f"AUDIO:{DATA}/voice.mp3"
    if low.startswith(".transcribe "): return groq_transcribe(m[12:].strip())
    if low.startswith(".vision "):
        parts = m.split(" ", 2)
        return gemini_vision(parts[1], parts[2] if len(parts)>2 else "Describe this")
    if low.startswith(".pdf "):
        try:
            import fitz
            doc = fitz.open(m[5:].split(" ")[0])
            text = "".join([p.get_text() for p in doc])[:8000]
            return "PDF Summary:\n" + groq_chat(f"Summarize this PDF in simple points:\n{text}")
        except Exception as e: return f"PDF error: {e}"
    if low.startswith(".imagine "):
        prompt = m[9:].strip()
        better = groq_chat(f"Make this a detailed image prompt, one line: {prompt}")
        url = f"https://image.pollinations.ai/prompt/{requests.utils.quote(better)}?width=1024&height=1024&seed=42&nologo=true"
        return f"IMAGE:{url}\n{better}"
    if low.startswith(".song "):
        q = m[6:]
        subprocess.run(["yt-dlp","-x","--audio-format","mp3","-o",f"{DATA}/song.%(ext)s",f"ytsearch1:{q}"], timeout=60)
        return f"AUDIO:{DATA}/song.mp3\n{q}"
    if low.startswith(".video ") or low.startswith(".tiktok ") or low.startswith(".insta ") or low.startswith(".yt "):
        return f"VIDEO_DL:{m.split(' ',1)[1]}"
    if low == ".anime":
        lst = load("anime_list.json", [])
        return "Anime List:\n" + "\n".join([f"{i+1}. {a}" for i,a in enumerate(lst)]) if lst else "No anime yet."
    if low.startswith(".anime add "):
        lst = load("anime_list.json", []); lst.append(m[11:]); save("anime_list.json", lst); return f"Added: {m[11:]}"
    if low.startswith(".todo "):
        todos = load("todos.json", []); todos.append({"text": m[6:], "time": str(datetime.datetime.now())}); save("todos.json", todos); return "Todo saved"
    if low == ".todo":
        todos = load("todos.json", [])
        return "Todos:\n" + "\n".join([f"- {t['text']}" for t in todos]) if todos else "No todos"
    if low.startswith(".remind "):
        rems = load("reminds.json", []); rems.append(m[8:]); save("reminds.json", rems); return f"Reminder saved: {m[8:]}"
    if low == ".weather" or low == ".news":
        w = requests.get("https://wttr.in/Kampala?format=j1", timeout=10).json()
        cur = w["current_condition"][0]
        news = groq_chat("Give 5 latest Uganda news headlines today, short bullet list.")
        return f"Kampala: {cur['temp_C']}C, {cur['weatherDesc'][0]['value']}\n\nUganda News:\n{news}"
    if low.startswith(".short "):
        r = requests.get(f"https://is.gd/create.php?format=simple&url={m[7:].strip()}", timeout=10)
        return f"Short: {r.text}"
    if low.startswith(".qr "):
        return f"IMAGE:https://api.qrserver.com/v1/create-qr-code/?size=300x300&data={requests.utils.quote(m[4:].strip())}"
    if low.startswith(".shot "):
        return f"IMAGE:https://image.thum.io/get/width/1200/crop/800/noanimate/{m[6:].strip()}"
    if m.startswith("."): return groq_chat(f"User said: {m}. Answer as Mahir Bot, short and helpful.")
    return groq_chat(m)
if __name__ == "__main__":
    inp = sys.argv[1] if len(sys.argv)>1 else ""
    print(handle(inp))