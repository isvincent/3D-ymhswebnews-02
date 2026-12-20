/**
 * Tone.js 星際觀測站互動音訊合成引擎
 * 提供環境太空共鳴音、全息介面回饋音、鏡頭飛行音效、角色語音合成與機械運轉音。
 */

class SoundEngine {
  constructor() {
    this.enabled = false;
    this.initialized = false;
    this.ambientLoop = null;
    this.lastHoverTime = 0;
  }

  async init() {
    if (this.initialized) return;
    if (typeof window.Tone === 'undefined') {
      console.warn('[音訊] Tone.js 尚未載入，跳過音訊初始化。');
      return;
    }

    const Tone = window.Tone;
    await Tone.start();

    this.masterVol = new Tone.Volume(-8).toDestination();
    this.reverb = new Tone.Reverb({ decay: 3.4, wet: 0.35 }).connect(this.masterVol);

    // 全息按鈕與終端點擊合成器
    this.uiSynth = new Tone.PolySynth(Tone.Synth, {
      maxPolyphony: 6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.008, decay: 0.18, sustain: 0.04, release: 0.35 }
    }).connect(this.reverb);

    // 角色與機器人互動合成器
    this.voiceSynth = new Tone.MonoSynth({
      oscillator: { type: 'triangle' },
      filter: { Q: 3, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.01, decay: 0.16, sustain: 0.1, release: 0.25 },
      filterEnvelope: {
        attack: 0.01,
        decay: 0.15,
        sustain: 0.2,
        release: 0.2,
        baseFrequency: 350,
        octaves: 3
      }
    }).connect(this.reverb);

    // 機械與鏡頭推進濾波器音效
    this.mechFilter = new Tone.Filter(650, 'bandpass').connect(this.reverb);
    this.mechSynth = new Tone.FMSynth({
      harmonicity: 2.5,
      modulationIndex: 6,
      envelope: { attack: 0.03, decay: 0.32, sustain: 0.08, release: 0.4 }
    }).connect(this.mechFilter);

    // 深空觀測站背景呼吸和弦
    this.ambientFilter = new Tone.Filter(420, 'lowpass').connect(this.reverb);
    this.ambientPad = new Tone.PolySynth(Tone.Synth, {
      maxPolyphony: 4,
      oscillator: { type: 'sine' },
      envelope: { attack: 2.2, decay: 1.5, sustain: 0.7, release: 3.5 }
    }).connect(this.ambientFilter);
    this.ambientPad.volume.value = -16;

    const chords = [
      ['C3', 'G3', 'D4', 'E4'],
      ['A2', 'E3', 'B3', 'C4'],
      ['F2', 'C3', 'G3', 'A3'],
      ['G2', 'D3', 'A3', 'B3']
    ];
    let chordIdx = 0;

    this.ambientLoop = new Tone.Loop((time) => {
      if (!this.enabled) return;
      this.ambientPad.triggerAttackRelease(chords[chordIdx % chords.length], '3.5n', time, 0.35);
      chordIdx++;
    }, '4.5s');

    Tone.Transport.bpm.value = 72;
    this.initialized = true;
  }

  async toggle(forceState) {
    const target = typeof forceState === 'boolean' ? forceState : !this.enabled;
    if (target && !this.initialized) {
      try {
        await this.init();
      } catch (err) {
        console.warn('[音訊] 初始化失敗：', err);
        return false;
      }
    }
    if (!this.initialized) return false;

    const Tone = window.Tone;
    this.enabled = target;
    if (this.enabled) {
      if (Tone.context.state !== 'running') {
        await Tone.context.resume();
      }
      if (Tone.Transport.state !== 'started') {
        Tone.Transport.start();
      }
      if (this.ambientLoop && this.ambientLoop.state !== 'started') {
        this.ambientLoop.start(0);
      }
      this.playConfirm();
    } else {
      if (this.ambientPad) {
        this.ambientPad.releaseAll();
      }
    }
    return this.enabled;
  }

  playHover() {
    if (!this.enabled || !this.initialized) return;
    const now = performance.now();
    if (now - this.lastHoverTime < 90) return;
    this.lastHoverTime = now;
    const Tone = window.Tone;
    this.uiSynth.triggerAttackRelease('E6', '0.03', Tone.now(), 0.14);
  }

  playSelect() {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();
    this.uiSynth.triggerAttackRelease('C5', '0.08', t, 0.42);
    this.uiSynth.triggerAttackRelease('G5', '0.14', t + 0.055, 0.48);
  }

  playConfirm() {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();
    this.uiSynth.triggerAttackRelease(['C5', 'E5', 'B5'], '0.18', t, 0.36);
  }

  playFly() {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();
    this.mechFilter.frequency.setValueAtTime(280, t);
    this.mechFilter.frequency.exponentialRampToValueAtTime(1150, t + 0.25);
    this.mechFilter.frequency.exponentialRampToValueAtTime(360, t + 0.65);
    this.mechSynth.triggerAttackRelease('G3', '0.45', t, 0.32);
  }

  playBatchSwitch() {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();
    const notes = ['D5', 'F#5', 'A5', 'D6'];
    notes.forEach((n, idx) => {
      this.uiSynth.triggerAttackRelease(n, '0.07', t + idx * 0.045, 0.32);
    });
  }

  playCharacterVoice(roleId) {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();

    if (roleId === 'droid') {
      // 助理機器人嗶波俏皮電子音
      const seq = ['G5', 'D6', 'B5', 'E6', 'C6'];
      seq.forEach((note, i) => {
        this.voiceSynth.triggerAttackRelease(note, '0.06', t + i * 0.065, 0.55);
      });
    } else if (roleId === 'commander') {
      this.uiSynth.triggerAttackRelease('E5', '0.09', t, 0.45);
      this.uiSynth.triggerAttackRelease('A5', '0.11', t + 0.08, 0.45);
      this.uiSynth.triggerAttackRelease('C#6', '0.18', t + 0.16, 0.5);
    } else if (roleId === 'engineer') {
      this.mechSynth.triggerAttackRelease('C4', '0.12', t, 0.45);
      this.mechSynth.triggerAttackRelease('G4', '0.16', t + 0.1, 0.45);
    } else {
      // 領航分析官諾瓦
      const arp = ['F5', 'A5', 'C6', 'E6'];
      arp.forEach((n, i) => {
        this.uiSynth.triggerAttackRelease(n, '0.1', t + i * 0.06, 0.35);
      });
    }
  }

  playMechAction(kind = 'servo') {
    if (!this.enabled || !this.initialized) return;
    const Tone = window.Tone;
    const t = Tone.now();
    if (kind === 'core') {
      this.mechFilter.frequency.setValueAtTime(240, t);
      this.mechFilter.frequency.exponentialRampToValueAtTime(1800, t + 0.5);
      this.mechSynth.triggerAttackRelease('C3', '0.6', t, 0.55);
      this.uiSynth.triggerAttackRelease(['G5', 'C6', 'E6'], '0.35', t + 0.15, 0.4);
    } else {
      this.mechFilter.frequency.setValueAtTime(520, t);
      this.mechFilter.frequency.exponentialRampToValueAtTime(980, t + 0.22);
      this.mechSynth.triggerAttackRelease('D4', '0.24', t, 0.42);
    }
  }
}

export const soundEngine = new SoundEngine();
