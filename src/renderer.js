// DOM elements
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const userTime = document.getElementById('user-time');
const localTime = document.getElementById('local-time');
const simTimeRow = document.getElementById('sim-time-row');
const zuluTime = document.getElementById('zulu-time');
const simrateValue = document.getElementById('simrate-value');
const overlayToggle = document.getElementById('overlay-toggle');
const overlayHint = document.getElementById('overlay-hint');
const rateButtons = document.querySelectorAll('.rate-btn');

// Update user's local time every second
function updateUserTime() {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const seconds = now.getSeconds().toString().padStart(2, '0');
  userTime.textContent = `${hours}:${minutes}:${seconds}`;
}
setInterval(updateUserTime, 1000);
updateUserTime();

// Format sim rate for display
function formatSimRate(rate) {
  if (rate >= 1) {
    return Math.round(rate) + 'x';
  } else {
    return '1/' + Math.round(1 / rate) + 'x';
  }
}

// Update UI with sim data
function updateUI(data) {
  // Connection status
  if (data.connected) {
    statusDot.classList.remove('disconnected');
    statusDot.classList.add('connected');
    statusText.textContent = 'Connected to MSFS';
  } else {
    statusDot.classList.add('disconnected');
    statusDot.classList.remove('connected');
    statusText.textContent = 'Connecting to MSFS...';
  }

  // Sim Time - only show if in flight (valid time data)
  const hasSimTime = data.localTime && data.localTime !== '00:00:00' && data.connected;
  if (hasSimTime) {
    simTimeRow.style.display = 'flex';
    localTime.textContent = data.localTime;
    zuluTime.textContent = data.zuluTime || '--:--:--';
  } else {
    simTimeRow.style.display = 'none';
    zuluTime.textContent = '--:--:--';
  }

  // Sim rate
  simrateValue.textContent = formatSimRate(data.simRate || 1);

  // Highlight active rate button
  rateButtons.forEach(btn => {
    const btnRate = parseFloat(btn.dataset.rate);
    if (Math.abs(btnRate - data.simRate) < 0.01) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Overlay toggle
  if (data.overlayVisible) {
    overlayToggle.classList.add('on');
    overlayToggle.classList.remove('off');
    overlayToggle.textContent = 'Overlay: ON';
    overlayHint.textContent = 'Press to disable the overlay';
  } else {
    overlayToggle.classList.remove('on');
    overlayToggle.classList.add('off');
    overlayToggle.textContent = 'Overlay: OFF';
    overlayHint.textContent = 'Press to enable the overlay';
  }
}

// Set up event listeners
rateButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const rate = parseFloat(btn.dataset.rate);
    window.simConnect.setSimRate(rate);
  });
});

overlayToggle.addEventListener('click', () => {
  window.simConnect.toggleOverlay();
});

// Listen for sim data updates (event-based, no polling)
window.simConnect.onSimDataUpdate((data) => {
  updateUI(data);
});

// Get initial data
window.simConnect.getSimData().then(updateUI);
