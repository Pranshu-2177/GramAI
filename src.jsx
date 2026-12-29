import {recordTurn,voiceRequest} from './voice'
import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Sprout, Phone, PhoneOff, Volume2, VolumeX, Mic, Send, ArrowUpRight, MessageSquareText, RotateCcw, Wheat, Flame, Landmark, AudioLines, CircleHelp, X, Languages, ShieldCheck} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'

const copy={
 en:['English','I’m a farmer. What support can I get?','How do I get a cooking gas connection?','Can I open a zero-balance bank account?','What documents do I need?','How do I apply?','Type your question…','Choose a question below or use Hands-free demo to speak.'],
 hi:['हिन्दी','मैं किसान हूँ। मुझे क्या सहायता मिलेगी?','गैस कनेक्शन कैसे मिलेगा?','बिना पैसे के बैंक खाता खोल सकता हूँ?','कौन से दस्तावेज़ चाहिए?','आवेदन कैसे करें?','अपना सवाल लिखें…','नीचे सवाल चुनें या मेनू सुनने के लिए कॉल शुरू करें।'],
 gu:['ગુજરાતી','હું ખેડૂત છું. મને શું સહાય મળશે?','ગેસ કનેક્શન કેવી રીતે મળે?','શું હું ઝીરો બેલેન્સ ખાતું ખોલી શકું?','કયા દસ્તાવેજો જોઈએ?','અરજી કેવી રીતે કરવી?','તમારો પ્રશ્ન લખો…','નીચે પ્રશ્ન પસંદ કરો અથવા મેનુ સાંભળવા કૉલ શરૂ કરો.']
}
const speech=window.speechSynthesis
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
function App(){
 const [lang,L]=useState('en'), [active,A]=useState(false), [log,H]=useState([]), [topic,T]=useState(null),[draft,D]=useState(''),[busy,B]=useState(false),[seconds,S]=useState(0),[notice,N]=useState(''),[listening,M]=useState(false),[sound,V]=useState(true)
 const [more,setMore]=useState(false)
 const rec=useRef(), chat=useRef(), guide=useRef(), serial=useRef(0), voiceId=useRef(0)
 const t=copy[lang], locale=lang+'-IN'
 useEffect(()=>{if(active){const timer=setInterval(()=>S(s=>s+1),1000);return()=>clearInterval(timer)}},[active])
 useEffect(()=>{chat.current.scrollTop=chat.current.scrollHeight},[log,busy])
 const [level,setLevel]=useState(0),[devices,setDevices]=useState([]),[device,setDevice]=useState('')
 const finishRecording=useRef(), single=useRef(false)
 const [phase,setPhase]=useState('')
 const auto=useRef(false), capture=useRef(), player=useRef(), output=useRef(), nextTurn=useRef()
 const muted=useRef(false)
 function stopMic(){
  finishRecording.current=null;setLevel(0)
  capture.current?.abort(); capture.current=null
  const r=rec.current; rec.current=null;r?.abort();M(false)
 }
 function quiet(){
  voiceId.current++;speech?.cancel()
  output.current?.abort();output.current=null
  player.current?.close();player.current=null
 }
 function stopAuto(message=''){
  single.current=false;auto.current=false;setPhase('');stopMic();quiet();N(message)
 }
 nextTurn.current=async()=>{
  if(!auto.current)return
  const controller=capture.current=new AbortController()
  const {signal}=controller
  setPhase('Opening mic…')
  try{
   const pcm=await recordTurn(signal,finish=>{
    setPhase('Listening…');finishRecording.current=finish
    navigator.mediaDevices.enumerateDevices().then(items=>setDevices(items.filter(d=>d.kind==='audioinput' && d.deviceId))).catch(()=>{})
   },setLevel,device)
   signal.throwIfAborted()
   setPhase('Transcribing…')
   const text=await voiceRequest('listen',{lang,pcm},signal)
   signal.throwIfAborted()
   capture.current=null
   if(single.current){stopAuto();ask(text)}
   else ask(text,text,true)
  }catch(e){
   if(!signal.aborted)stopAuto({
    NotAllowedError:'Allow microphone access in Chrome site settings and Windows privacy settings.',
    NotFoundError:'No microphone detected. Connect a mic and try again.',
    NotReadableError:'Cannot open this microphone. Close other recording apps or choose another mic.',
    OverconstrainedError:'Selected mic unavailable. Choose Default microphone.',
    TimeoutError:'Transcription timed out. Try browser recognition.'
   }[e.name]||e.message)
  }
 }
 function startAuto(once=false){
  if(auto.current)return stopAuto()
  stopMic();quiet();N('');V(true);muted.current=false
  single.current=once;auto.current=true
  if(!active){H([]);S(0);A(true)}
  nextTurn.current()
 }
 function speak(answer){
  quiet()
  const id=voiceId.current
  const done=()=>{
   if(id!==voiceId.current || !auto.current)return
   setPhase('Ready…')
   setTimeout(()=>{if(id===voiceId.current && auto.current)nextTurn.current()},450)
  }
  const cloud=async()=>{
   if(id!==voiceId.current)return
   if(auto.current)setPhase('Preparing voice…')
   try{
    const controller=output.current=new AbortController()
    const bytes=await voiceRequest('speak',{lang,text:answer},controller.signal)
    if(id!==voiceId.current)return
    const ctx=player.current=new AudioContext()
    await ctx.resume()
    const node=ctx.createBufferSource()
    node.buffer=await ctx.decodeAudioData(bytes)
    if(id!==voiceId.current)return
    node.connect(ctx.destination)
    node.onended=()=>{if(id===voiceId.current){player.current=null;ctx.close();done()}}
    if(auto.current)setPhase('Speaking…')
    node.start()
   }catch{
    if(id===voiceId.current)stopAuto('Audio unavailable. Read the reply below or try a different language.')
   }
  }
  const voices=speech?.getVoices()||[]
  const voice=voices.find(v=>v.lang===locale)||voices.find(v=>v.lang.startsWith(lang))
  if(!voice)return cloud()
  const u=new SpeechSynthesisUtterance(answer)
  u.lang=locale;u.voice=voice
  u.onerror=cloud;u.onend=done
  if(auto.current)setPhase('Speaking…')
  speech.speak(u)
 }
 function end(clear=false){
  serial.current++;stopAuto();A(false);setMore(false);B(false);T(null);N('');D('')
  if(clear){H([]);S(0)}
 }
 async function ask(question,label=question,fromVoice=false){
  if(!question.trim()||busy)return
  if(!fromVoice)stopAuto();else setPhase('Thinking…')
  stopMic();quiet();N('');D('');B(true)
  const id=++serial.current
  if(!active){S(0);A(true)}
  H(old=>[...(active?old:[]),...(label?[{user:true,answer:label}]:[])])
  try{
   const history=active && topic ? log.filter(m=>m.user&&!/^[0-9*#]+$/.test(m.answer)).slice(-3).map(m=>m.answer) : []
   const res=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lang,question,topic,more,history}),signal:AbortSignal.timeout(22000)})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(id!==serial.current)return
   H(old=>[...old,data]);T(data.topic);setMore(Boolean(data.more))
   if(!muted.current && (!fromVoice||auto.current))speak(data.answer)
   if(window.innerWidth<=780 && chat.current.getBoundingClientRect().top>window.innerHeight-160) chat.current.scrollIntoView({block:'center'})
  }catch{if(id===serial.current)stopAuto('Could not reach the assistant. Check FastAPI and try again.')}
  finally{if(id===serial.current)B(false)}
 }
 function browserMic(){
  if(auto.current)stopAuto()
  if(listening)return stopMic()
  if(!Recognition)return N('Speech recognition unavailable. Type or use the keypad.')
  quiet();N('')
  const r=rec.current=new Recognition()
  r.lang=locale;r.onresult=e=>{if(rec.current===r)ask(e.results[0][0].transcript.slice(0,300))}
  r.onerror=()=>{if(rec.current===r)N('Could not hear you. Check microphone access or type below.')}
  r.onend=()=>{if(rec.current===r)stopMic()}
  try{r.start();M(true)}catch{stopMic();N('Microphone unavailable. Try typing.')}
 }
 return <>
 <header><div className="wrap flex items-center justify-between"><div className="flex items-center gap-3"><span className="brand"><Sprout size={25}/></span><strong>Gram<span>AI</span></strong><small>One Call. Endless Opportunities.</small></div>
 <button onClick={()=>guide.current.showModal()}><CircleHelp size={18}/>How it works</button></div></header>
 <main className="wrap">
 <section className="flex flex-wrap items-center justify-between gap-4"><h1>Call simulator</h1>
 <div className="flex items-center gap-3"><Languages size={20}/><div className="langs flex">{Object.keys(copy).map(l=><button key={l} aria-pressed={l===lang} onClick={()=>{if(l!==lang){end(true);L(l)}}}>{copy[l][0]}</button>)}</div></div></section>
 <div className="layout">
 <article className="phone">
 <div className="scene">
 <button aria-label={sound?'Mute voice':'Enable voice'} onClick={()=>{muted.current=sound;if(sound)stopAuto();else if(log.length&&!log.at(-1).user)speak(log.at(-1).answer);V(!sound)}}>{sound?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>
 <h2>GramAI</h2><div className="status"><i className={active?'pulse':''}/>{phase|| (active?'Connected':log.length?'Call ended':'Ready to call')}</div>
 <div className="timer">{[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}</div>
 </div>
 <div className="pad">{[...'123456789*0#'].map((n,i)=><button key={n} disabled={busy} onClick={()=>ask(n)}>{n}<span>{['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ','','+',''][i]}</span></button>)}</div>
 <button className={'call '+(active?'hang':'')} onClick={()=>active?end():ask('0','')}>{active?<PhoneOff size={21}/>:<Phone size={21} fill="currentColor"/>}{active?'End call':'Start keypad menu'}</button>
 <button className="hands" aria-pressed={!!phase} disabled={busy&&!phase} onClick={()=>startAuto()}><Mic size={17}/>{phase?(single.current?'Cancel recording':'Stop hands-free'):'Hands-free demo'}</button>
 <div className="micTools">
 {phase==='Listening…' && <div className="micRow"><meter aria-label="Mic level" min="0" max="100" value={level}/><button onClick={()=>finishRecording.current?.()}>Send now</button></div>}
 {devices.length>0 && <select aria-label="Microphone input" value={device} onChange={e=>{stopAuto();setDevice(e.target.value)}}>
 <option value="">Default microphone</option>{devices.filter(d=>d.deviceId!=='default').map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Mic '+(i+1)}</option>)}</select>}
 {!phase && <p>Use Hands-free demo to speak and ask follow-ups.</p>}
 {notice && Recognition && <button disabled={busy} onClick={browserMic}>{listening?'Stop browser mic':'Try browser recognition'}</button>}
 </div>
 </article>
 <article className="conversation">
 <div className="bar flex items-center justify-between"><h2 className="flex items-center gap-3"><MessageSquareText size={21}/>Conversation</h2><button onClick={()=>end(true)} disabled={!log.length&&!draft&&!notice&&!active}><RotateCcw size={16}/>Reset</button></div>
 <div className="body" ref={chat} aria-live="polite" lang={lang}>
 {!log.length&&!busy?<div className="empty"><div className="wave"><AudioLines size={30}/></div><h3>{['Namaste! I’m GramAI.','नमस्ते! मैं ग्राम एआई हूँ।','નમસ્તે! હું ગ્રામ એઆઈ છું.'][Object.keys(copy).indexOf(lang)]}</h3><p>{t[7]}</p></div>:log.map((m,i)=><div key={i} className={m.user?'user bubble':'bubble'}><b>{m.user?'You':m.engine==='gemini'?'GramAI · Gemini':m.engine==='fallback'?'GramAI · Gemini unavailable · Local guide':'GramAI · Local guide'}</b>{m.answer}{m.url&&<a href={m.url} target="_blank" rel="noreferrer">{m.name} · Official source <ArrowUpRight size={14}/></a>}</div>)}
 {busy&&<p>Connecting…</p>}
 </div>
 <div className="options"><div className="flex items-center justify-between"><div className="label">{more?'USE THE KEYPAD':topic?'FOLLOW-UP QUESTIONS':'TRY A QUESTION'}</div>
 <button className="more" disabled={busy} onClick={()=>ask(more?'0':'*')}>{more?{en:'0 Main menu',hi:'0 मुख्य मेनू',gu:'0 મુખ્ય મેનુ'}[lang]:{en:'✳ More schemes',hi:'✳ और योजनाएँ',gu:'✳ વધુ યોજનાઓ'}[lang]}</button></div>
 {!more&&(topic?[4,5]:[1,2,3]).map(n=>{const Icon=[null,Wheat,Flame,Landmark][n];return <button key={n} disabled={busy} onClick={()=>ask(String(n),t[n])}>{Icon&&<span><Icon size={18}/></span>}{t[n]}<ArrowUpRight size={17}/></button>})}</div>
 {notice&&<p role="alert">{notice}</p>}
 <form onSubmit={e=>{e.preventDefault();ask(draft)}}><button type="button" aria-label="Microphone" disabled={busy} className={listening||phase==='Listening…'?'live':''} onClick={()=>phase==='Listening…'?finishRecording.current?.():startAuto(true)}><Mic size={21}/></button><input value={draft} maxLength={300} onChange={e=>D(e.target.value)} placeholder={listening?'Listening…':t[6]}/><button aria-label="Send" disabled={busy||!draft.trim()}><Send size={18}/></button></form>
 </article></div>
 <footer><ShieldCheck size={16}/>Mic audio goes to Gemini or your browser’s speech provider. Replies may use AI speech. Use fictional details only.</footer>
 </main>
 <dialog ref={guide}><button aria-label="Close" onClick={()=>guide.current.close()}><X/></button><h2>How it works</h2><p>Choose a language and press Start keypad menu. The small mic records a single question. Selecting a question, typing or pressing a key also starts a session. Switching languages clears the call.</p><p>1 · PM-KISAN<br/>2 · Ujjwala<br/>3 · Jan Dhan<br/>4 · Documents for the selected scheme<br/>5 · How to apply<br/>* · Seven more schemes, then choose 1–7<br/>0 · Main menu</p><p>Hands-free demo records one short question at a time until stopped. Wait for Listening before each question. Audio goes to Gemini. The microphone and voice depend on browser support. Your browser may send speech to its provider. Gemini may receive your question and up to three earlier questions. Keypad answers use the local guide. AI can make mistakes. Confirm current rules with the relevant office.</p></dialog>
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
