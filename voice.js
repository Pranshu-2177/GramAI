// One short utterance at a time. Closing a turn releases its microphone tracks.
export async function voiceRequest(action, payload, signal) {
  const res = await fetch('/api/voice/' + action, {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload), signal: AbortSignal.any([signal, AbortSignal.timeout(21000)])
  })
  if (!res.ok) throw Error('Voice request failed')
  return action === 'listen' ? (await res.json()).text : res.arrayBuffer()
}

export async function recordTurn(signal, onReady) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {echoCancellation:true, noiseSuppression:true, channelCount:1}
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
    let count=0, loud=0, silence=0
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(false),20000)
      const finish=ok=>{
        clearTimeout(timer)
        node.disconnect()
        node.onaudioprocess=null
        if(ok)resolve()
        else reject(Error('No voice detected'))
      }
      signal.addEventListener('abort',()=>finish(false),{once:true})
      node.onaudioprocess=e=>{
        const input=e.inputBuffer.getChannelData(0)
        let energy=0
        for(const v of input){
          energy+=v*v
          samples[count++]=Math.max(-1, Math.min(1,v))*32767
        }
        if(Math.sqrt(energy/input.length)>.014){loud++;silence=0}
        else silence++
        if(count>=samples.length || (loud>=2 && silence>=9) || (!loud && count>160000))finish(loud>=2)
      }
      onReady()
    })
    const bytes=new Uint8Array(samples.buffer,0,Math.min(samples.length,count)*2)
    let binary=''
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(binary)
  } finally {
    stream.getTracks().forEach(track=>track.stop())
    context?.close()
  }
}
