const STORAGE_KEY = 'pomodoroAppState';
const display = document.getElementById('display');
const timerStatus = document.getElementById('timerStatus');
const timerRing = document.getElementById('timerRing');

const defaultState = {
  sessions: {},
  goal: 8,
  theme: 'dark',
  autoStart: false,
  soundEnabled: true
};

let state = loadState();
let defaultMinutes = 25;
let currentMode = 'focus';
let timeLeft = defaultMinutes * 60;
let timerId = null;
let endsAt = null;
let modeTipTimer = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== 'object') return { ...defaultState };
    return {
      ...defaultState,
      sessions: saved.sessions && typeof saved.sessions === 'object' ? saved.sessions : {},
      goal: [4, 6, 8, 10, 12].includes(Number(saved.goal)) ? Number(saved.goal) : 8,
      theme: saved.theme === 'light' ? 'light' : 'dark',
      autoStart: saved.autoStart === true,
      soundEnabled: saved.soundEnabled !== false
    };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getToday() {
  const today = state.sessions[dateKey()];
  if (!today || typeof today !== 'object') return { sessions: 0, minutes: 0 };
  return {
    sessions: Number.isFinite(today.sessions) && today.sessions >= 0 ? today.sessions : 0,
    minutes: Number.isFinite(today.minutes) && today.minutes >= 0 ? today.minutes : 0
  };
}

function setTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  document.getElementById('themeBtn').textContent = theme === 'dark' ? '☀' : '☾';
  document.getElementById('themeBtn').setAttribute('aria-label', theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap');
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#101310' : '#edf0e9';
  saveState();
}

function updateDisplay() {
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const progress = defaultMinutes > 0 ? (1 - timeLeft / (defaultMinutes * 60)) * 360 : 0;

  renderTimerDigits(formatted);
  timerRing.style.setProperty('--progress', `${progress}deg`);
  document.title = timerId ? `${formatted} — Fokus` : 'Fokus — Latihan Konsentrasi';
}

function renderTimerDigits(formatted) {
  const previous = display.dataset.value;
  if (!previous) {
    display.replaceChildren(...[...formatted].map(character => {
      if (character === ':') {
        const colon = document.createElement('span');
        colon.className = 'timer-colon';
        colon.textContent = character;
        return colon;
      }
      const slot = document.createElement('span');
      slot.className = 'digit-slot';
      slot.dataset.value = character;
      const digit = document.createElement('span');
      digit.className = 'digit-current';
      digit.textContent = character;
      slot.appendChild(digit);
      return slot;
    }));
    display.dataset.value = formatted;
    return;
  }

  [...formatted].forEach((character, index) => {
    const slot = display.children[index];
    if (character === ':' || slot.dataset.value === character) return;

    const current = slot.querySelector('.digit-current');
    const next = document.createElement('span');
    next.className = 'digit-entering';
    next.textContent = character;
    slot.replaceChildren(current, next);
    slot.classList.add('rolling');
    next.addEventListener('animationend', () => {
      slot.replaceChildren(next);
      next.className = 'digit-current';
      slot.classList.remove('rolling');
    }, { once: true });
    slot.dataset.value = character;
  });
  display.dataset.value = formatted;
  display.setAttribute('aria-label', `${formatted.slice(0, 2)} menit ${formatted.slice(3)} detik`);
}

function updatePhaseBadge(label, active = false) {
  const badge = document.getElementById('phaseBadge');
  document.getElementById('phaseLabel').textContent = label;
  badge.classList.toggle('active', active);
}

function setMode(minutes, button) {
  pauseTimer();
  currentMode = button.dataset.mode;
  defaultMinutes = minutes;
  timeLeft = minutes * 60;

  const labels = {
    focus: 'Siap mulai',
    short: 'Pulihkan energi',
    long: 'Istirahat lebih lama'
  };
  timerStatus.textContent = labels[currentMode];
  updatePhaseBadge(currentMode === 'focus' ? 'FOKUS' : 'JEDA');

  document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
  button.classList.add('active');
  moveIndicator(button);
  showModeTip(currentMode);
  updateDisplay();
}

function moveIndicator(activeBtn) {
  const modes = activeBtn.closest('.modes');
  const indicator = modes.querySelector('.tab-indicator');
  indicator.style.width = `${activeBtn.offsetWidth}px`;
  indicator.style.height = `${activeBtn.offsetHeight}px`;
  indicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
}

function resizeModeIndicator() {
  moveIndicator(document.querySelector('.mode-btn.active'));
}

function initializeModeIndicator() {
  const modesContainer = document.querySelector('.modes');
  moveIndicator(modesContainer.querySelector('.mode-btn.active'));
  requestAnimationFrame(() => modesContainer.classList.add('is-ready'));
}

function observeModeIndicatorSize() {
  const modesContainer = document.querySelector('.modes');
  if ('ResizeObserver' in window) {
    const modesObserver = new ResizeObserver(resizeModeIndicator);
    modesObserver.observe(modesContainer);
    modesContainer.querySelectorAll('.mode-btn').forEach(button => modesObserver.observe(button));
  }
  window.addEventListener('resize', resizeModeIndicator, { passive: true });
  if (document.fonts?.ready) document.fonts.ready.then(resizeModeIndicator);
}

function showModeTip(mode) {
  const descriptions = {
    focus: 'Fokus · 25 menit untuk satu hal penting.',
    short: 'Jeda singkat · 5 menit untuk rehat sejenak.',
    long: 'Jeda panjang · 15 menit untuk pulihkan energi.'
  };
  const tip = document.getElementById('modeTip');
  tip.textContent = descriptions[mode];
  tip.classList.add('visible');
  clearTimeout(modeTipTimer);
  modeTipTimer = setTimeout(() => tip.classList.remove('visible'), 2600);
}

function startTimer() {
  if (timerId !== null) return;
  endsAt = Date.now() + timeLeft * 1000;
  timerStatus.textContent = currentMode === 'focus' ? 'Fokus penuh. Kamu pasti bisa.' : 'Tarik napas, pulihkan energi.';
  updatePhaseBadge(currentMode === 'focus' ? 'FOKUS' : 'JEDA', true);
  document.getElementById('startBtn').disabled = true;
  document.getElementById('pauseBtn').disabled = false;

  timerId = setInterval(() => {
    timeLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    updateDisplay();

    if (timeLeft === 0) {
      completeTimer();
    }
  }, 250);
}

function pauseTimer() {
  if (timerId !== null) {
    timeLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  }
  clearInterval(timerId);
  timerId = null;
  endsAt = null;
  document.getElementById('startBtn').disabled = false;
  document.getElementById('pauseBtn').disabled = true;
  if (timeLeft > 0) {
    timerStatus.textContent = 'Sesi dijeda';
    updatePhaseBadge('DIJEDA');
  }
  updateDisplay();
}

function resetTimer() {
  pauseTimer();
  timeLeft = defaultMinutes * 60;
  timerStatus.textContent = currentMode === 'focus' ? 'Siap mulai' : 'Siap beristirahat';
  updatePhaseBadge(currentMode === 'focus' ? 'SIAP' : 'JEDA');
  updateDisplay();
}

function completeTimer() {
  pauseTimer();
  playChime();

  let reachedGoal = false;
  if (currentMode === 'focus') {
    const key = dateKey();
    const today = state.sessions[key] || { sessions: 0, minutes: 0 };
    today.sessions += 1;
    today.minutes += defaultMinutes;
    state.sessions[key] = today;
    saveState();
    renderStats();
    reachedGoal = today.sessions === state.goal;
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('Sesi selesai!', {
      body: currentMode === 'focus' ? 'Kerja bagus. Saatnya istirahat.' : 'Istirahat selesai. Siap mulai lagi?',
    });
  }

  if (reachedGoal) showToast(`Target hari ini tercapai: ${state.goal} sesi. Mantap!`);
  else showToast(currentMode === 'focus' ? 'Sesi selesai. Kerja bagus—ambil jeda.' : 'Jeda selesai. Siap untuk sesi berikutnya?');

  const nextMode = currentMode === 'focus'
    ? (getToday().sessions % 4 === 0 ? 'long' : 'short')
    : 'focus';
  const nextButton = document.querySelector(`[data-mode="${nextMode}"]`);
  setMode(Number(nextButton.dataset.minutes), nextButton);

  if (state.autoStart) {
    startTimer();
  } else {
    timerStatus.textContent = currentMode === 'focus' ? 'Sesi berikutnya siap' : 'Jeda selesai, lanjut kapan saja';
  }
}

function playChime() {
  if (!state.soundEnabled) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const context = new AudioContext();
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.0001, context.currentTime + index * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + index * 0.14 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + index * 0.14 + 0.25);
    oscillator.start(context.currentTime + index * 0.14);
    oscillator.stop(context.currentTime + index * 0.14 + 0.26);
  });
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3500);
}

function calculateStreak() {
  let streak = 0;
  const cursor = new Date();

  while (true) {
    const day = state.sessions[dateKey(cursor)];
    if (!day || day.sessions === 0) {
      if (streak === 0 && dateKey(cursor) === dateKey()) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    }
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderStats() {
  const today = getToday();
  document.getElementById('todaySessions').textContent = today.sessions;
  document.getElementById('todayMinutes').textContent = today.minutes;
  document.getElementById('currentStreak').textContent = calculateStreak();
  document.getElementById('goalSummary').textContent = `${Math.min(today.sessions, state.goal)} dari ${state.goal} sesi`;

  const progress = Math.min(100, (today.sessions / state.goal) * 100);
  document.getElementById('goalProgress').style.width = `${progress}%`;
  document.getElementById('goalTrack').setAttribute('aria-valuenow', String(Math.round(progress)));

  const chart = document.getElementById('historyChart');
  chart.innerHTML = '';
  const values = [];
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const day = state.sessions[dateKey(date)] || { sessions: 0 };
    values.push(day.sessions);
  }
  const max = Math.max(...values, state.goal, 1);

  values.forEach((value, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const column = document.createElement('div');
    column.className = 'history-day';
    column.innerHTML = `
      <div class="history-value">${value}</div>
      <div class="history-bar-wrap"><div class="history-bar" style="height:${Math.max(value ? 10 : 4, (value / max) * 100)}%"></div></div>
      <span>${date.toLocaleDateString('id-ID', { weekday: 'narrow' })}</span>
    `;
    chart.appendChild(column);
  });
}

document.querySelectorAll('.mode-btn').forEach(button => {
  button.addEventListener('click', () => setMode(Number(button.dataset.minutes), button));
});
document.getElementById('startBtn').addEventListener('click', startTimer);
document.getElementById('pauseBtn').addEventListener('click', pauseTimer);
document.getElementById('resetBtn').addEventListener('click', resetTimer);

document.getElementById('themeBtn').addEventListener('click', () => {
  setTheme(state.theme === 'dark' ? 'light' : 'dark');
});

document.getElementById('statsToggle').addEventListener('click', event => {
  const expanded = event.currentTarget.getAttribute('aria-expanded') === 'true';
  const card = document.getElementById('statsCard');
  const main = document.querySelector('main');
  const timerCard = document.querySelector('.timer-card');
  const content = document.getElementById('statsContent');
  event.currentTarget.setAttribute('aria-expanded', String(!expanded));
  card.classList.toggle('is-collapsed', expanded);
  main.classList.toggle('stats-collapsed', expanded);
  content.setAttribute('aria-hidden', String(expanded));
  content.inert = expanded;
  timerCard.classList.remove('animate-bloom');
  requestAnimationFrame(() => {
    timerCard.classList.add('animate-bloom');
    timerCard.addEventListener('animationend', () => timerCard.classList.remove('animate-bloom'), { once: true });
  });
});

document.getElementById('dailyGoal').value = String(state.goal);
document.getElementById('dailyGoal').addEventListener('change', event => {
  state.goal = Number(event.target.value);
  saveState();
  renderStats();
});

document.getElementById('autoStart').checked = state.autoStart;
document.getElementById('autoStart').addEventListener('change', event => {
  state.autoStart = event.target.checked;
  saveState();
});

document.getElementById('soundEnabled').checked = state.soundEnabled;
document.getElementById('soundEnabled').addEventListener('change', event => {
  state.soundEnabled = event.target.checked;
  saveState();
});

document.getElementById('resetStatsBtn').addEventListener('click', () => {
  if (window.confirm('Hapus semua catatan sesi dan progres latihan?')) {
    state.sessions = {};
    saveState();
    renderStats();
  }
});

document.getElementById('notificationBtn').addEventListener('click', async () => {
  if (!('Notification' in window)) {
    showToast('Browser ini belum mendukung notifikasi.');
    return;
  }

  const permission = await Notification.requestPermission();
  const button = document.getElementById('notificationBtn');
  if (permission === 'granted') {
    button.classList.add('enabled');
    button.textContent = 'Notifikasi aktif';
    showToast('Notifikasi selesai diaktifkan.');
  } else {
    button.classList.remove('enabled');
    showToast('Izin notifikasi belum diaktifkan.');
  }
});

if ('Notification' in window && Notification.permission === 'granted') {
  const notificationButton = document.getElementById('notificationBtn');
  notificationButton.classList.add('enabled');
  notificationButton.textContent = 'Notifikasi aktif';
}

document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (event.code === 'Space') {
    event.preventDefault();
    timerId === null ? startTimer() : pauseTimer();
  }
  if (event.key.toLowerCase() === 'r') {
    resetTimer();
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && timerId !== null) {
    timeLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    if (timeLeft === 0) completeTimer();
    else updateDisplay();
  }
});

setTheme(state.theme);
renderStats();
updateDisplay();
initializeModeIndicator();
observeModeIndicatorSize();
