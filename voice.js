// One short utterance at a time. Closing a turn releases its microphone tracks.
export async function voiceRequest(action, payload, signal) {
  const res = await fetch('/api/voice/' + action, {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload), signal: AbortSignal.any([signal, AbortSignal.timeout(21000)])
  })
  if (!res.ok) throw Error({
    422:'Audio arrived but no clear words were recognized. Try a shorter question.',
    503:'Check GEMINI_API_KEY in .env and restart FastAPI.',
    502:'Audio arrived but Gemini failed. Check the server terminal or try browser recognition.',
    404:'Restart FastAPI with the updated code.'
  }[res.status] || 'Voice service failed ('+res.status+').')
  return action === 'listen' ? (await res.json()).text : res.arrayBuffer()
}

export async function recordTurn(signal, onReady, onLevel, deviceId) {
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Open in Chrome at http://localhost:8000 and allow microphone access.')
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {echoCancellation:true, autoGainControl:true, noiseSuppression:false, channelCount:1, ...(deviceId?{deviceId:{exact:deviceId}}:{})}
  })
  let context
  try {
    signal.throwIfAborted()
    context = new AudioContext({sampleRate:16000})
    await context.resume()
    signal.throwIfAborted()
    const source = context.createMediaStreamSource(stream)
    const node = context.createScriptProcessor(2048,1,1)
    source.connect(node)
    node.connect(context.destination)
    const samples = new Int16Array(16000*18)
    let count=0, loud=0, silence=0, peak=0, floor=.0015
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(loud>=2),20000)
      const finish=ok=>{
        clearTimeout(timer)
        signal.removeEventListener('abort',cancel)
        node.disconnect()
        node.onaudioprocess=null
        if(ok)resolve()
        else reject(Error('No microphone signal. Check mute, Windows input volume and the selected mic.'))
      }
      const cancel=()=>finish(false)
      signal.addEventListener('abort',cancel,{once:true})
      node.onaudioprocess=e=>{
        const input=e.inputBuffer.getChannelData(0)
        let energy=0
        for(const v of input){
          energy+=v*v
          peak=Math.max(peak,Math.abs(v))
          samples[count++]=Math.max(-1, Math.min(1,v))*32767
        }
        const rms=Math.sqrt(energy/input.length)
        onLevel(Math.min(100,Math.round(500*Math.sqrt(rms))))
        floor=Math.min(.004, rms, floor*1.04)
        if(rms>Math.max(.0012, floor*1.8)){loud++;silence=0}
        else silence++
        if(count>=samples.length || (loud>=2 && silence>=9) || (!loud && count>160000))finish(loud>=2)
      }
      onReady(()=>finish(count>=3200 && peak>.0001),stream.getAudioTracks()[0].label)
    })
    // Boost soft recordings before converting to the API's PCM format.
    const gain=Math.min(25,.85/peak)
    if(gain>1)for(let i=0;i<Math.min(samples.length,count);i++)samples[i]*=gain
    const bytes=new Uint8Array(samples.buffer,0,Math.min(samples.length,count)*2)
    let binary=''
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(binary)
  } finally {
    stream.getTracks().forEach(track=>track.stop())
    context?.close()
  }
}
