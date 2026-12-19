// All synthesis happens locally. The game loop only controls native Web Audio
// nodes. Cache a combustion loop per engine and share the stereo road textures.
const cars = [
  // Relative arrival times at the exhaust collector, cylinder levels, pipe resonance and boost.
  { timing: [0, .20, -.06, .16], power: [1.08, .76, .98, .79], pipe: 106, turbo: 1 },
  { timing: [0, -.03, .02, .04], power: [.96, .93, .85, 1], pipe: 157, turbo: 0 },
  { timing: [0, -.03, .05, 0, -.01, .05], power: [1, .85, .93, 1.06, .88, 1], pipe: 128, turbo: 0 },
  { timing: [0, .04, -.10, .07, -.08], power: [.86, 1.1, .82, .86, 1], pipe: 133, turbo: 1.25 }
]
const roads = [
  // Rolling noise, gravel impacts, tire resonance, sharpness
  [.21, .26, 560, 1.2],
  [.15, .01, 930, 14],
  [.20, .19, 480, 1.7],
  [.12, .08, 1270, 4]
]
const headroom = .8
const cooldown = { impact: .18, tick: .3, go: .4, split: .22, finish: .8, record: .8 }
const clamp = x => Math.max(0, Math.min(1, x || 0))
const random = () => Math.random() * 2 - 1
const tau = Math.PI * 2
const ramp = (p, v, t, time = .035) => p.setTargetAtTime(v, t, time)

function engineBuffer(ctx, car) {
  // 3600 RPM = 30 four-stroke cycles per second. Wrap the impulse tails
  // onto the beginning so there is no click at the buffer boundary.
  const hz = 24000, cycles = 23, interval = hz / 30 / car.power.length
  const buffer = ctx.createBuffer(1, cycles * hz / 30, hz)
  const a = buffer.getChannelData(0)
  const shapes = []
  for (let k = 0; k < 5; k++) {
    const wave = new Float32Array(500)
    const f = tau * car.pipe * (.90 + .05 * k)
    for (let j = 0; j < wave.length; j++) {
      const t = j / hz
      wave[j] = Math.cos(f * t) + .38 * Math.cos(2.44 * f * t - .6)
    }
    shapes.push(wave)
  }
  const envelope = new Float32Array(500)
  for (let j = 0; j < envelope.length; j++) {
    const t = j / hz
    envelope[j] = Math.exp(-t * 395) * (1 - Math.exp(-t * 6600))
  }
  let energy = 0, mean = 0
  for (let i = 0; i < cycles * car.power.length; i++) {
    const k = i % car.power.length
    const start = Math.round((i + car.timing[k] + .12 + random() * .038) * interval)
    const amp = car.power[k] * (1 + .18 * random())
    const wave = shapes[Math.floor(Math.random() * shapes.length)]
    let turbulence = 0
    for (let j = 0; j < envelope.length; j++) {
      turbulence += .60 * (random() - turbulence)
      // Primary exhaust pulse and the delayed reflection in the manifold.
      const s = envelope[j] * amp * (wave[j] + .37 * turbulence)
      a[(start + j) % a.length] += s
      a[(start + j + 81) % a.length] -= s * .35
    }
  }
  for (let i = 0; i < a.length; i++) mean += a[i] / a.length
  for (let i = 0; i < a.length; i++) energy += (a[i] - mean) ** 2
  const scale = .24 / Math.sqrt(energy / a.length)
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - mean) * scale
  return buffer
}

function texture(ctx, stones) {
  const buffer = ctx.createBuffer(2, stones ? 33075 : 27000, 18000)
  for (let c = 0; c < 2; c++) {
    const a = buffer.getChannelData(c)
    let strike = 0, low = 0
    for (let i = 0; i < a.length; i++) {
      const n = random()
      if (!stones) { a[i] = n; continue }
      if (Math.random() < .006) strike = Math.random() ** 3
      strike *= .993
      low += .30 * (n - low)
      a[i] = (low * 1.30 + n * .12) * (strike + .035)
    }
  }
  return buffer
}

function filter(ctx, type, freq, q) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = freq
  node.Q.value = q
  return node
}

export class RallyAudio {
  constructor() {
    this.volume = .72
    this.engines = []
    this.lastCue = Object.create(null)
    this.active = false
  }

  // Browsers require the initial call to come from a touch, key or click.
  unlock() {
    this.activated = true
    if (!this.volume) return
    if (!this.ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) return
      try { this.ctx = new Audio({ latencyHint: 'interactive' }) } catch { return }
      const ctx = this.ctx
      this.master = ctx.createGain()
      this.master.gain.value = this.volume * headroom
      this.master.connect(ctx.destination)
      this.noise = texture(ctx, false)
      if (this.active) this.start()
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  setVolume(value) {
    this.volume = clamp(value)
    if (!this.ctx) {
      if (this.activated && this.volume) this.unlock()
      return
    }
    ramp(this.master.gain, this.volume * headroom, this.ctx.currentTime, .012)
    if (!this.volume) this.stop()
    else if (this.active && !this.motor) this.start()
  }

  driving(active, carId = 0, stageId = 0) {
    if (active && this.active && this.carId === carId && this.stageId === stageId) return
    this.active = active
    this.carId = carId
    this.stageId = stageId
    this.stop()
    if (active && this.ctx && this.volume) this.start()
  }

  start() {
    const ctx = this.ctx, t = ctx.currentTime
    this.car = cars[this.carId] || cars[0]
    this.road = roads[this.stageId] || roads[0]
    this.gear = null
    this.boost = this.load = 0
    this.shift = this.lastUpdate = this.vent = -1
    this.voices = []
    this.bus = ctx.createGain()
    this.bus.gain.value = 0
    this.bus.connect(this.master)
    const loop = (buffer, type, freq, q, rate = 1) => {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.playbackRate.value = rate
      const eq = filter(ctx, type, freq, q)
      const vol = ctx.createGain()
      vol.gain.value = 0
      src.connect(eq).connect(vol).connect(this.bus)
      src.start(t, Math.random() * buffer.duration)
      this.voices.push(src)
      return { freq: eq.frequency, level: vol.gain, rate: src.playbackRate }
    }
    this.stones ??= texture(ctx, true)
    this.engines[this.carId] ??= engineBuffer(ctx, this.car)
    this.motor = loop(this.engines[this.carId], 'lowpass', 730, 0, .25)
    this.intake = loop(this.noise, 'bandpass', 400, 1.4, .81)
    this.wind = loop(this.noise, 'lowpass', 240, 0)
    this.grit = loop(this.stones, 'lowpass', 3100, 0)
    this.skid = loop(this.noise, 'bandpass', this.road[2], this.road[3], .92)
    this.spool = this.car.turbo ? loop(this.noise, 'bandpass', 900, 40) : null
    const whine = ctx.createOscillator()
    const level = ctx.createGain()
    level.gain.value = 0
    whine.connect(level).connect(this.bus)
    whine.start(t)
    this.gears = { freq: whine.frequency, level: level.gain }
    this.voices.push(whine)
    ramp(this.motor.level, .18, t)
    ramp(this.bus.gain, 1, t, .045)
  }

  stop() {
    if (!this.motor) return
    const t = this.ctx.currentTime
    ramp(this.bus.gain, 0, t, .018)
    const bus = this.bus
    this.voices[0].onended = () => bus.disconnect()
    for (const src of this.voices) src.stop(t + .14)
    this.motor = this.voices = null
  }

  update(dt, data) {
    if (!this.motor) return
    const t = this.ctx.currentTime
    // Smoothing runs on the audio thread even at low or uneven frame rates.
    if (t - this.lastUpdate < .01) return
    dt = Math.min(.1, this.lastUpdate < 0 ? dt || .016 : t - this.lastUpdate)
    this.lastUpdate = t
    const speed = Math.abs(data.speed || 0)
    const moving = clamp(speed / 8)
    const fast = clamp(speed / 50)
    const rpm = Math.max(750, Math.min(8200, data.rpm || 900))
    const rev = rpm / 7800
    const gear = data.gear
    const slide = clamp(data.skid) * moving
    const rough = clamp(data.offroad)
    const throttle = clamp(data.throttle)
    const changed = this.gear !== null && gear !== this.gear && speed > 2
    if (changed && t > this.shift + .14) {
      this.shift = t
      this.burst(t, 165, .11, .50, .9)
      if (gear > this.gear && this.load > .45) {
        this.burst(t + .018, 650, .087, .19, .6)
      }
    }
    const cut = t - this.shift < .072
    if (this.boost > .24 && (changed || (this.load >= .55 && throttle < .55)) && t > this.vent + .3) {
      this.burst(t + .025, 3100, .43, .28 * this.boost, 2, 880)
      this.vent = t
    }
    this.gear = gear
    this.load = cut ? .04 : throttle
    this.boost += (this.load * clamp((rpm - 2100) / 3600) * this.car.turbo - this.boost)
      * (1 - Math.exp(-dt / (cut ? .055 : .23)))

    const pull = this.load * (.4 + .6 * rev)
    const idle = clamp((1500 - rpm) / 550)
    const pulse = 1 + idle * (.018 * Math.sin(t * 12) + random() * .009)
    ramp(this.motor.rate, rpm * (pulse + random() * .002) / 3600, t, cut ? .021 : .030)
    ramp(this.motor.level, .175 + .035 * rev + .206 * pull, t, .018)
    ramp(this.motor.freq, 790 + 570 * rev + 2100 * pull, t)
    ramp(this.intake.freq, 180 + 365 * rev, t)
    ramp(this.intake.level, .032 + .29 * pull, t)
    if (this.spool) {
      ramp(this.spool.freq, 1020 + 1420 * this.boost, t, .12)
      ramp(this.spool.level, .21 * this.boost, t)
    }
    ramp(this.gears.freq, 120 + speed * (gear < 0 ? 48 : 24), t)
    ramp(this.gears.level, moving * (gear < 0 ? .022 : .003 + .006 * rev), t)

    ramp(this.wind.freq, 180 + fast * 605, t)
    ramp(this.wind.level, moving * (.04 + fast * this.road[0] + .1 * rough), t)
    ramp(this.grit.rate, .62 + fast * .7, t)
    ramp(this.grit.level, moving * (this.road[1] * (.5 + fast) + .26 * rough + .16 * slide), t)
    const slip = clamp(slide + .1 * clamp(data.brake))
    ramp(this.skid.freq, this.road[2] * (.75 + .23 * slip + .3 * fast + .055 * random()), t)
    ramp(this.skid.level, slip * moving * (.27 + this.road[3] * .043) * (1 - rough * .4), t)
  }

  // Short-lived voices free themselves at the end of their envelopes.
  oneShot(src, t, duration, peak, eq) {
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + .004)
    env.gain.exponentialRampToValueAtTime(.00005, t + duration)
    env.connect(this.master)
    if (eq) {
      src.connect(eq).connect(env)
      src.start(t, Math.random() * .60)
    } else {
      src.connect(env)
      src.start(t)
    }
    src.stop(t + duration)
  }

  burst(t, hz, duration, gain, q, end = hz) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    src.playbackRate.value = 1 + random() * .10
    const eq = filter(this.ctx, 'bandpass', hz, q)
    eq.frequency.setValueAtTime(hz, t)
    eq.frequency.exponentialRampToValueAtTime(end, t + duration)
    this.oneShot(src, t, duration, gain, eq)
  }

  note(t, hz, duration, gain, end = hz) {
    const src = this.ctx.createOscillator()
    src.type = 'triangle'
    src.frequency.setValueAtTime(hz, t)
    src.frequency.exponentialRampToValueAtTime(end, t + duration)
    this.oneShot(src, t, duration, gain)
  }

  cue(name) {
    if (!this.ctx || !this.volume) return
    const t = this.ctx.currentTime
    if (t - this.lastCue[name] < (cooldown[name] || .045)) return
    this.lastCue[name] = t
    switch (name) {
      case 'move':
        this.burst(t, 1400, .044, .09, 1.2)
        this.note(t, 590, .049, .05, 380)
        break
      case 'select':
      case 'back':
        this.burst(t, 780, .08, .14, .75)
        this.note(t, name === 'back' ? 494 : 392, .12, .085)
        this.note(t + .043, name === 'back' ? 330 : 587, .17, .085)
        break
      case 'impact':
        this.note(t, 118, .4, .20, 32)
        this.burst(t, 235, .55, .75, .65, 74)
        this.burst(t, 2800, .25, .36, .7, 980)
        break
      case 'tick':
        this.note(t, 659, .29, .155)
        this.burst(t, 1900, .07, .15, 1)
        break
      case 'go':
        this.note(t, 988, .61, .18)
        this.note(t, 494, .53, .135)
        break
      case 'split':
        this.note(t, 784, .18, .08)
        this.note(t + .068, 988, .28, .092)
        break
      case 'finish':
      case 'record': {
        const notes = name === 'finish' ? [294, 440, 587, 740] : [392, 494, 587, 784, 988, 1175]
        notes.forEach((hz, i) => {
          this.note(t + i * .08, hz, .68, .128)
          this.note(t + i * .08, hz / 2, .56, .08)
        })
        break
      }
    }
  }
}
