const rewardDesigns = {
  coffee: {prop: "☕", color: "#804122", marks: 30, symbol: "", burst: "浪花四濺！"},
  slap: {prop: "🖐️", color: "#f09542", marks: 10, symbol: "✦", burst: "啪！"},
  keyboard: {prop: "⌨️", color: "#4f77ae", marks: 15, symbol: "▣", burst: "鍵帽噴飛！"},
  paper: {prop: "📄", color: "#fff5d6", marks: 15, symbol: "▰", burst: "辭呈來了！"},
  binder: {prop: "📁", color: "#d48922", marks: 14, symbol: "✦", burst: "轟！"},
  ult: {prop: "🕔", color: "#fcb636", marks: 24, symbol: "✦", burst: "準時下班！"},
};

const rewardSounds = {
  coffee: {noise: [[0, .11, 1200], [.09, .22, 2600], [.22, .16, 1900]]},
  slap: {noise: [[0, .085, 3400]], tones: [[0, 170, 75, .08]]},
  keyboard: {noise: [[0, .08, 1100], [.09, .04, 5100], [.15, .05, 3600]], tones: [[0, 120, 55, .13]]},
  paper: {noise: [[0, .16, 4200], [.13, .09, 5300]]},
  binder: {noise: [[.02, .12, 750]], tones: [[0, 130, 40, .27]]},
  ult: {tones: [[0, 262, 392, .13], [.1, 392, 523, .16], [.22, 523, 784, .27]]},
};

function playRewardSound(context, tool) {
  const sound = rewardSounds[tool];
  const now = context.currentTime;
  for (const [delay, duration, frequency] of sound.noise || []) {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    volume.gain.setValueAtTime(.16, now + delay);
    volume.gain.exponentialRampToValueAtTime(.002, now + delay + duration);
    source.connect(filter).connect(volume).connect(context.destination);
    source.start(now + delay);
  }
  for (const [delay, startHz, endHz, duration] of sound.tones || []) {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(startHz, now + delay);
    oscillator.frequency.exponentialRampToValueAtTime(endHz, now + delay + duration);
    volume.gain.setValueAtTime(.12, now + delay);
    volume.gain.exponentialRampToValueAtTime(.001, now + delay + duration);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(now + delay);
    oscillator.stop(now + delay + duration);
  }
}

function playRewardEffect(arena, target, tool) {
  const {prop, color, marks, symbol, burst} = rewardDesigns[tool];
  const area = arena.getBoundingClientRect();
  const boss = target.getBoundingClientRect();
  const effect = document.createElement("div");
  effect.className = `reward-effect reward-${tool}`;
  effect.setAttribute("aria-hidden", "true");
  effect.style.left = boss.left - area.left + boss.width / 2 + "px";
  effect.style.top = boss.top - area.top + boss.height * .39 + "px";
  effect.style.setProperty("--reward-color", color);
  const object = document.createElement("span");
  object.className = "reward-prop";
  object.textContent = prop;
  effect.append(object);
  if (tool === "coffee") {
    const spill = document.createElement("span");
    spill.className = "coffee-spill";
    effect.append(spill);
  }
  const ring = document.createElement("span");
  ring.className = "reward-ring";
  effect.append(ring);
  const caption = document.createElement("span");
  caption.className = "reward-caption";
  caption.textContent = burst;
  effect.append(caption);
  for (let i = 0; i < marks; i++) {
    const mark = document.createElement("span");
    mark.className = "reward-mark";
    mark.textContent = symbol;
    const angle = i / marks * Math.PI * 2;
    const distance = 46 + i % 5 * 17;
    mark.style.setProperty("--dx", Math.round(Math.cos(angle) * distance) + "px");
    mark.style.setProperty("--dy", Math.round(Math.sin(angle) * distance) + "px");
    mark.style.setProperty("--lag", i % 5 * 32 + "ms");
    mark.style.setProperty("--spin", (i % 2 ? -1 : 1) * (105 + i * 12) + "deg");
    effect.append(mark);
  }
  arena.append(effect);
  setTimeout(() => effect.remove(), 1800);
}
