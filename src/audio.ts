type Scene = "title" | "town" | "tower" | "battle" | "boss" | "victory";

class AudioManager {
  private context?: AudioContext;
  private music?: OscillatorNode;
  private gain?: GainNode;
  private scene?: Scene;

  unlock() {
    if (typeof AudioContext === "undefined") return;
    this.context ??= new AudioContext();
    void this.context.resume();
  }

  setScene(scene: Scene, musicVolume: number, masterVolume: number) {
    if (this.scene === scene) {
      if (this.gain) this.gain.gain.value = musicVolume * masterVolume * 0.035;
      return;
    }
    this.scene = scene;
    if (!this.context) return;
    this.music?.stop();
    const frequencies: Record<Scene, number> = {
      title: 55,
      town: 82.4,
      tower: 48.9,
      battle: 73.4,
      boss: 41.2,
      victory: 110,
    };
    this.music = this.context.createOscillator();
    this.gain = this.context.createGain();
    this.music.type =
      scene === "battle" || scene === "boss" ? "sawtooth" : "triangle";
    this.music.frequency.value = frequencies[scene];
    this.gain.gain.value = musicVolume * masterVolume * 0.035;
    this.music.connect(this.gain).connect(this.context.destination);
    this.music.start();
  }

  sfx(
    kind: "menu" | "hit" | "guard" | "heal" | "treasure",
    volume: number,
    master: number,
  ) {
    if (!this.context) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const frequencies = {
      menu: 330,
      hit: 95,
      guard: 180,
      heal: 520,
      treasure: 740,
    };
    osc.type = kind === "hit" ? "square" : "sine";
    osc.frequency.setValueAtTime(frequencies[kind], this.context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      frequencies[kind] * 1.35,
      this.context.currentTime + 0.09,
    );
    gain.gain.setValueAtTime(volume * master * 0.12, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      this.context.currentTime + 0.12,
    );
    osc.connect(gain).connect(this.context.destination);
    osc.start();
    osc.stop(this.context.currentTime + 0.13);
  }
}

export const audio = new AudioManager();
