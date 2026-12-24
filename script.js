let defaultMinutes = 25;
let timeLeft = defaultMinutes * 60;
let timerId = null;

const display = document.getElementById('display');

function updateDisplay() {
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  display.textContent = formatted;
  document.title = `${formatted} - Pomodoro Timer`;
}

function setMode(minutes, button) {
  pauseTimer();
  defaultMinutes = minutes;
  timeLeft = minutes * 60;
  updateDisplay();

  document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
  button.classList.add('active');
}

function startTimer() {
  if (timerId !== null) return;
  timerId = setInterval(() => {
    if (timeLeft > 0) {
      timeLeft--;
      updateDisplay();
    } else {
      pauseTimer();
      alert("Time's up!");
    }
  }, 1000);
}

function pauseTimer() {
  clearInterval(timerId);
  timerId = null;
}

function resetTimer() {
  pauseTimer();
  timeLeft = defaultMinutes * 60;
  updateDisplay();
}

updateDisplay();
