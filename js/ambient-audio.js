/* Starfield — Opt-in Procedural Web Audio Soundscapes & Event-Synced Retro SFX
 * Muted by default; initializes AudioContext strictly on explicit user toggle.
 * Synthesizes 8 mode-matched vintage soundscapes with zero external audio files:
 *   aquarium (filter hum + bubbles), ocean (surf swells + distant seagulls + splashes),
 *   mystery (night wind + distant rolling thunder + owl hoots), toasters (wing flutter + toast ding),
 *   baddog (room tone + playful retro bark), rain (shower + distant thunder),
 *   cosmos (warm fifth harmonic pad), and crt (whisper-quiet 60Hz/120Hz analog hum).
 */
(function () {
  "use strict";

  const AQUARIUM_MODES = new Set(["fishtank", "ad_aquarium", "plus95_underwater", "sgi_atlantis"]);
  const OCEAN_MODES = new Set(["sierra_castaway", "osx_beach"]);
  const MYSTERY_MODES = new Set(["plus95_mystery"]);
  const TOASTER_MODES = new Set(["ad_toasters"]);
  const DOG_MODES = new Set(["ad_baddog"]);
  const RAIN_MODES = new Set(["rain", "ad_hardrain", "raindropsglass", "lightning"]);
  const COSMOS_MODES = new Set([
    "starfield", "warp", "osx_cosmos", "plus95_space", "osx_flurry",
    "osx_spectrum", "osx_arabesque", "demo_elevated", "x11_glplanet"
  ]);

  function profileForMode(mode) {
    if (AQUARIUM_MODES.has(mode)) return "aquarium";
    if (OCEAN_MODES.has(mode)) return "ocean";
    if (MYSTERY_MODES.has(mode)) return "mystery";
    if (TOASTER_MODES.has(mode)) return "toasters";
    if (DOG_MODES.has(mode)) return "baddog";
    if (RAIN_MODES.has(mode)) return "rain";
    if (COSMOS_MODES.has(mode)) return "cosmos";
    return "crt";
  }

  class AmbientAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.noiseFilter = null;
      this.noiseGain = null;
      this.padGain = null;
      this.humGain = null;
      this.lfoGain = null;
      this.lfo = null;
      this.enabled = false;
      this.active = true;
      this.volume = 0.7;
      this.profile = "crt";
      this.mode = "";
      this.sfxTimer = 0;
    }

    ensureStarted() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        this.ctx = ctx;

        const master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(ctx.destination);
        this.master = master;

        const bufLen = ctx.sampleRate * 3;
        const buf = ctx.createBuffer(2, bufLen, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const data = buf.getChannelData(ch);
          let last = 0;
          for (let i = 0; i < bufLen; i++) {
            const w = Math.random() * 2 - 1;
            last = (last + 0.06 * w) / 1.06;
            data[i] = last * 2.8;
          }
        }
        this.noiseBuf = buf;

        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;

        const nf = ctx.createBiquadFilter();
        nf.type = "lowpass";
        nf.frequency.value = 420;
        nf.Q.value = 0.7;

        const ng = ctx.createGain();
        ng.gain.value = 0.0;
        noise.connect(nf);
        nf.connect(ng);
        ng.connect(master);
        noise.start();
        this.noiseFilter = nf;
        this.noiseGain = ng;

        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.14;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0;
        lfo.connect(lfoG);
        lfoG.connect(nf.frequency);
        lfo.start();
        this.lfo = lfo;
        this.lfoGain = lfoG;

        const pg = ctx.createGain();
        pg.gain.value = 0.0;
        pg.connect(master);
        for (const [freq, amp] of [[110, 0.55], [164.81, 0.35], [220, 0.22]]) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.value = freq;
          const g = ctx.createGain();
          g.gain.value = amp;
          osc.connect(g);
          g.connect(pg);
          osc.start();
        }
        this.padGain = pg;

        const hg = ctx.createGain();
        hg.gain.value = 0.0;
        hg.connect(master);
        for (const [freq, amp] of [[60, 0.65], [120, 0.30]]) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.value = freq;
          const g = ctx.createGain();
          g.gain.value = amp;
          osc.connect(g);
          g.connect(hg);
          osc.start();
        }
        this.humGain = hg;
        return true;
      } catch {
        return false;
      }
    }

    playBubble() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const baseF = 340 + Math.random() * 440;
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.9, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g); g.connect(this.master);
      osc.start(now); osc.stop(now + 0.12);
    }

    playSeagull() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f0 = 1520 + Math.random() * 280;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.24, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.66, now + 0.38);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g); g.connect(this.master);
      osc.start(now); osc.stop(now + 0.44);
    }

    playOwlHoot() {
      const now = this.ctx.currentTime;
      for (const [off, dur, fStart, fEnd] of [[0, 0.28, 430, 390], [0.42, 0.48, 415, 345]]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(fStart, now + off);
        osc.frequency.exponentialRampToValueAtTime(fEnd, now + off + dur);
        g.gain.setValueAtTime(0.0001, now + off);
        g.gain.linearRampToValueAtTime(0.07, now + off + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(now + off); osc.stop(now + off + dur + 0.02);
      }
    }

    playThunder() {
      if (!this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(220, now);
      lp.frequency.exponentialRampToValueAtTime(52, now + 1.8);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
      src.connect(lp); lp.connect(g); g.connect(this.master);
      src.start(now); src.stop(now + 2.2);
    }

    playToasterEvent() {
      const now = this.ctx.currentTime;
      if (Math.random() < 0.24) {
        // Two-part classic chrome toaster spring click + harmonic brass bell ding
        for (const [freq, amp, dur] of [[1760, 0.052, 0.52], [3520, 0.022, 0.26], [5280, 0.008, 0.14]]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + 0.015);
          g.gain.setValueAtTime(0.0001, now + 0.015);
          g.gain.linearRampToValueAtTime(amp, now + 0.021);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.015 + dur);
          osc.connect(g); g.connect(this.master);
          osc.start(now + 0.015); osc.stop(now + 0.04 + dur);
        }
        if (this.noiseBuf) {
          const clickSrc = this.ctx.createBufferSource();
          clickSrc.buffer = this.noiseBuf;
          const hp = this.ctx.createBiquadFilter();
          hp.type = "bandpass"; hp.frequency.value = 2400; hp.Q.value = 2.2;
          const cg = this.ctx.createGain();
          cg.gain.setValueAtTime(0.0001, now);
          cg.gain.linearRampToValueAtTime(0.08, now + 0.004);
          cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
          clickSrc.connect(hp); hp.connect(cg); cg.connect(this.master);
          clickSrc.start(now); clickSrc.stop(now + 0.028);
        }
      } else if (this.noiseBuf) {
        // Soft feathered wing flutter whoosh
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(560, now);
        bp.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.07);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        src.connect(bp); bp.connect(g); g.connect(this.master);
        src.start(now); src.stop(now + 0.24);
      }
    }

    playRetroBark() {
      const now = this.ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.22;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(240 + i * 30, t0);
        osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.04);
        osc.frequency.exponentialRampToValueAtTime(160, t0 + 0.14);
        lp.type = "lowpass"; lp.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.06, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
        osc.connect(lp); lp.connect(g); g.connect(this.master);
        osc.start(t0); osc.stop(t0 + 0.17);
      }
    }

    scheduleSFX() {
      window.clearTimeout(this.sfxTimer);
      this.sfxTimer = 0;
      if (!this.enabled || !this.active || !this.ctx || !this.master) return;
      const p = this.profile;
      let nextMs = 0;
      if (p === "aquarium") {
        this.playBubble();
        nextMs = 320 + Math.random() * 950;
      } else if (p === "ocean") {
        this.playSeagull();
        nextMs = 3800 + Math.random() * 4800;
      } else if (p === "mystery") {
        if (Math.random() < 0.45) this.playThunder();
        else this.playOwlHoot();
        nextMs = 4200 + Math.random() * 5200;
      } else if (p === "toasters") {
        this.playToasterEvent();
        nextMs = 950 + Math.random() * 1400;
      } else if (p === "baddog") {
        this.playRetroBark();
        nextMs = 3600 + Math.random() * 4400;
      } else if (p === "rain" && this.mode === "lightning") {
        this.playThunder();
        nextMs = 5200 + Math.random() * 6000;
      }
      if (nextMs > 0) {
        this.sfxTimer = window.setTimeout(() => this.scheduleSFX(), nextMs);
      }
    }

    update(enabled, mode, active = true, volume = null) {
      this.enabled = Boolean(enabled);
      this.active = Boolean(active);
      if (typeof volume === "number" && Number.isFinite(volume)) {
        this.volume = Math.max(0.05, Math.min(1.0, volume));
      }
      this.mode = mode || "";
      const prevProfile = this.profile;
      this.profile = profileForMode(this.mode);

      if (!this.enabled || !this.active) {
        window.clearTimeout(this.sfxTimer);
        this.sfxTimer = 0;
        if (this.ctx && this.master) {
          const now = this.ctx.currentTime;
          this.master.gain.cancelScheduledValues(now);
          this.master.gain.setTargetAtTime(0.0001, now, 0.075);
          if (this.ctx.state === "running") {
            window.setTimeout(() => {
              if ((!this.enabled || !this.active) && this.ctx && this.ctx.state === "running") {
                this.ctx.suspend().catch(() => {});
              }
            }, 280);
          }
        }
        return;
      }

      if (!this.ensureStarted()) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      const targetMaster = 0.04 + this.volume * 0.28;
      this.master.gain.cancelScheduledValues(now);
      if (prevProfile !== this.profile && this.master.gain.value > 0.01) {
        // Gentle dip-and-swell crossfade across soundscape transitions
        this.master.gain.setTargetAtTime(targetMaster * 0.28, now, 0.06);
        this.master.gain.setTargetAtTime(targetMaster, now + 0.14, 0.14);
      } else {
        this.master.gain.setTargetAtTime(targetMaster, now, 0.14);
      }
      const p = this.profile;
      if (p === "aquarium") {
        this.noiseFilter.frequency.setTargetAtTime(340, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.32, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(40, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
      } else if (p === "ocean") {
        this.noiseFilter.frequency.setTargetAtTime(480, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.50, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(260, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
      } else if (p === "mystery") {
        this.noiseFilter.frequency.setTargetAtTime(360, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.24, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(160, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.05, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
      } else if (p === "toasters" || p === "baddog") {
        this.noiseFilter.frequency.setTargetAtTime(220, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.06, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(0, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.05, now, 0.15);
      } else if (p === "rain") {
        this.noiseFilter.frequency.setTargetAtTime(1450, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.34, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(180, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
      } else if (p === "cosmos") {
        this.noiseFilter.frequency.setTargetAtTime(260, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.06, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(20, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.22, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
      } else {
        this.noiseFilter.frequency.setTargetAtTime(220, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.08, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(0, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.09, now, 0.15);
      }
      if (prevProfile !== p || !this.sfxTimer) {
        window.clearTimeout(this.sfxTimer);
        this.sfxTimer = window.setTimeout(() => this.scheduleSFX(), 650);
      }
    }
  }

  window.StarfieldAudio = new AmbientAudioEngine();
})();
