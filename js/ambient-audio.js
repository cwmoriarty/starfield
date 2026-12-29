/* Starfield — Opt-in Procedural Web Audio Ambient Soundscapes
 * Muted by default; initializes AudioContext strictly on explicit user toggle.
 * Synthesizes 5 mode-matched ambient soundscapes with zero external audio files:
 *   aquarium (filter hum + bubbles), ocean (surf swells), rain (soft shower),
 *   cosmos (warm fifth harmonic pad), and crt (whisper-quiet 60Hz/120Hz analog hum).
 */
(function () {
  "use strict";

  const AQUARIUM_MODES = new Set(["fishtank", "ad_aquarium", "plus95_underwater", "sgi_atlantis"]);
  const OCEAN_MODES = new Set(["sierra_castaway", "osx_beach"]);
  const RAIN_MODES = new Set(["rain", "ad_hardrain", "raindropsglass", "lightning"]);
  const COSMOS_MODES = new Set([
    "starfield", "warp", "osx_cosmos", "plus95_space", "osx_flurry",
    "osx_spectrum", "osx_arabesque", "demo_elevated", "x11_glplanet"
  ]);

  function profileForMode(mode) {
    if (AQUARIUM_MODES.has(mode)) return "aquarium";
    if (OCEAN_MODES.has(mode)) return "ocean";
    if (RAIN_MODES.has(mode)) return "rain";
    if (COSMOS_MODES.has(mode)) return "cosmos";
    return "crt";
  }

  class AmbientAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseFilter = null;
      this.noiseGain = null;
      this.padGain = null;
      this.humGain = null;
      this.lfoGain = null;
      this.lfo = null;
      this.enabled = false;
      this.active = true;
      this.profile = "crt";
      this.bubbleTimer = 0;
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

        // Shared 3-second looped brown/pink-tinted noise buffer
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

        // Slow ocean/filter swell LFO
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.14;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0;
        lfo.connect(lfoG);
        lfoG.connect(nf.frequency);
        lfo.start();
        this.lfo = lfo;
        this.lfoGain = lfoG;

        // Warm cosmic fifth pad (110 Hz + 164.8 Hz)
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

        // Whisper-quiet 60Hz/120Hz analog CRT cabinet hum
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

    scheduleBubble() {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = 0;
      if (!this.enabled || !this.active || this.profile !== "aquarium" || !this.ctx || !this.master) return;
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
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
      this.bubbleTimer = window.setTimeout(() => this.scheduleBubble(), 320 + Math.random() * 950);
    }

    update(enabled, mode, active = true) {
      this.enabled = Boolean(enabled);
      this.active = Boolean(active);
      this.profile = profileForMode(mode);

      if (!this.enabled || !this.active) {
        window.clearTimeout(this.bubbleTimer);
        this.bubbleTimer = 0;
        if (this.ctx && this.master) {
          const now = this.ctx.currentTime;
          this.master.gain.setTargetAtTime(0.0001, now, 0.08);
          if (this.ctx.state === "running") {
            window.setTimeout(() => {
              if ((!this.enabled || !this.active) && this.ctx && this.ctx.state === "running") {
                this.ctx.suspend().catch(() => {});
              }
            }, 260);
          }
        }
        return;
      }

      if (!this.ensureStarted()) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(0.22, now, 0.12);
      const p = this.profile;
      if (p === "aquarium") {
        this.noiseFilter.frequency.setTargetAtTime(340, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.32, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(40, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
        if (!this.bubbleTimer) this.scheduleBubble();
      } else if (p === "ocean") {
        this.noiseFilter.frequency.setTargetAtTime(480, now, 0.15);
        this.noiseGain.gain.setTargetAtTime(0.50, now, 0.15);
        this.lfoGain.gain.setTargetAtTime(260, now, 0.15);
        this.padGain.gain.setTargetAtTime(0.0, now, 0.15);
        this.humGain.gain.setTargetAtTime(0.0, now, 0.15);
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
      if (p !== "aquarium") {
        window.clearTimeout(this.bubbleTimer);
        this.bubbleTimer = 0;
      }
    }
  }

  window.StarfieldAudio = new AmbientAudioEngine();
})();
