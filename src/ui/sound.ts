let context: AudioContext | undefined;
let releaseTimer: number | undefined;
const cue = {
  quest: [523, 784], level: [392, 523, 659, 784], badge: [587, 740, 880],
  redeem: [392, 523, 622], theme: [440, 659, 880, 1047],
};

export function playSound(name: keyof typeof cue, volume: number) {
  if (!volume || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    const audio = context;
    void audio.resume().catch(() => {});
    cue[name].forEach((frequency, index) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const start = audio.currentTime + index * .09;
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.08 * volume + .0001, start + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .18);
      osc.connect(gain).connect(audio.destination);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(start); osc.stop(start + .19);
    });
    window.clearTimeout(releaseTimer);
    releaseTimer = window.setTimeout(() => {
      context = undefined;
      void audio.close().catch(() => {});
    }, 600);
  } catch { /* Audio availability does not affect game actions. */ }
}
