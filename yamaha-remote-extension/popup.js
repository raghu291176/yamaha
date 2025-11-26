/**
 * Yamaha Remote - Popup Script
 *
 * Handles UI interactions and communicates with the background service worker
 */

// ============================================
// STATE
// ============================================

let port = null;
let currentState = {
  ip: null,
  isConnected: false,
  status: null,
  deviceInfo: null,
  inputs: [],
  scenes: [],
  soundPrograms: [],
  maxVolume: 161
};

// ============================================
// DOM ELEMENTS
// ============================================

const elements = {
  // Panels
  setupPanel: document.getElementById('setup-panel'),
  controlPanel: document.getElementById('control-panel'),
  settingsPanel: document.getElementById('settings-panel'),

  // Connection status
  connectionStatus: document.getElementById('connection-status'),
  statusText: document.querySelector('.status-text'),

  // Setup elements
  ipInput: document.getElementById('ip-input'),
  btnConnect: document.getElementById('btn-connect'),
  btnScan: document.getElementById('btn-scan'),
  scanProgress: document.getElementById('scan-progress'),
  scanResults: document.getElementById('scan-results'),
  setupError: document.getElementById('setup-error'),

  // Device info
  deviceInfo: document.getElementById('device-info'),
  deviceName: document.querySelector('.device-name'),
  deviceIp: document.querySelector('.device-ip'),

  // Main controls
  btnPower: document.getElementById('btn-power'),
  btnMute: document.getElementById('btn-mute'),
  volumeSlider: document.getElementById('volume-slider'),
  volumeDisplay: document.getElementById('volume-display'),
  btnVolDown: document.getElementById('btn-vol-down'),
  btnVolUp: document.getElementById('btn-vol-up'),

  // Dropdowns
  inputSelect: document.getElementById('input-select'),
  sceneSection: document.getElementById('scene-section'),
  sceneSelect: document.getElementById('scene-select'),
  soundProgramSection: document.getElementById('sound-program-section'),
  soundProgramSelect: document.getElementById('sound-program-select'),

  // Playback
  playbackSection: document.getElementById('playback-section'),
  nowPlaying: document.getElementById('now-playing'),
  trackInfo: document.querySelector('.track-info'),
  btnPrev: document.getElementById('btn-prev'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  btnNext: document.getElementById('btn-next'),

  // Actions
  btnRefresh: document.getElementById('btn-refresh'),
  btnSettings: document.getElementById('btn-settings'),
  btnBack: document.getElementById('btn-back'),

  // Settings
  settingsIp: document.getElementById('settings-ip'),
  settingsModel: document.getElementById('settings-model'),
  settingsFirmware: document.getElementById('settings-firmware'),
  btnChangeIp: document.getElementById('btn-change-ip'),
  btnDisconnect: document.getElementById('btn-disconnect')
};

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', init);

function init() {
  // Connect to background service worker
  connectToBackground();

  // Set up event listeners
  setupEventListeners();

  // Request initial state
  sendMessage({ action: 'GET_STATE' })
    .then(response => {
      if (response.success && response.data) {
        updateState(response.data);
        if (response.data.isConnected) {
          loadReceiverData();
        }
      }
    })
    .catch(err => console.error('Failed to get initial state:', err));
}

function connectToBackground() {
  port = chrome.runtime.connect({ name: 'yamaha-popup' });

  port.onMessage.addListener(handleMessage);

  port.onDisconnect.addListener(() => {
    console.log('Disconnected from background, reconnecting...');
    setTimeout(connectToBackground, 1000);
  });
}

function handleMessage(message) {
  console.log('Received message:', message);

  switch (message.type) {
    case 'STATUS_UPDATE':
      updateState({
        status: message.data,
        isConnected: message.isConnected,
        ip: message.ip
      });
      updateStatusUI();
      break;

    case 'CONNECTION_ERROR':
      updateState({ isConnected: false });
      updateConnectionStatus('disconnected', message.error);
      break;

    case 'DISCONNECTED':
      updateState({ isConnected: false, ip: null, status: null });
      showSetupPanel();
      break;

    case 'SCAN_PROGRESS':
      elements.scanProgress.querySelector('span').textContent = message.message;
      break;

    case 'RESPONSE':
      // Handled by promise resolution
      break;
  }
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
  // Setup panel
  elements.btnConnect.addEventListener('click', handleConnect);
  elements.btnScan.addEventListener('click', handleScan);
  elements.ipInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleConnect();
  });

  // Power & Mute
  elements.btnPower.addEventListener('click', handlePowerToggle);
  elements.btnMute.addEventListener('click', handleMuteToggle);

  // Volume
  elements.volumeSlider.addEventListener('input', handleVolumeChange);
  elements.volumeSlider.addEventListener('change', handleVolumeSet);
  elements.btnVolDown.addEventListener('click', () => handleVolumeStep('down'));
  elements.btnVolUp.addEventListener('click', () => handleVolumeStep('up'));

  // Input & Scene
  elements.inputSelect.addEventListener('change', handleInputChange);
  elements.sceneSelect.addEventListener('change', handleSceneChange);
  elements.soundProgramSelect.addEventListener('change', handleSoundProgramChange);

  // Playback
  elements.btnPrev.addEventListener('click', () => handlePlayback('previous'));
  elements.btnPlayPause.addEventListener('click', () => handlePlayback('play_pause'));
  elements.btnNext.addEventListener('click', () => handlePlayback('next'));

  // Navigation
  elements.btnRefresh.addEventListener('click', handleRefresh);
  elements.btnSettings.addEventListener('click', showSettingsPanel);
  elements.btnBack.addEventListener('click', showControlPanel);

  // Settings
  elements.btnChangeIp.addEventListener('click', () => {
    showSetupPanel();
    elements.ipInput.value = currentState.ip || '';
  });
  elements.btnDisconnect.addEventListener('click', handleDisconnect);
}

// ============================================
// HANDLERS
// ============================================

async function handleConnect() {
  const ip = elements.ipInput.value.trim();

  if (!ip) {
    showSetupError('Please enter an IP address');
    return;
  }

  // Validate IP format
  const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
  if (!ipRegex.test(ip)) {
    showSetupError('Invalid IP address format');
    return;
  }

  hideSetupError();
  setConnecting(true);

  try {
    const response = await sendMessage({ action: 'SET_IP', data: { ip } });

    if (response.success) {
      updateState({
        ip,
        isConnected: true,
        deviceInfo: response.data.deviceInfo
      });
      await loadReceiverData();
      showControlPanel();
    } else {
      showSetupError(response.error || 'Failed to connect to receiver');
    }
  } catch (error) {
    showSetupError('Connection failed: ' + error.message);
  } finally {
    setConnecting(false);
  }
}

async function handleScan() {
  hideSetupError();
  elements.scanProgress.classList.remove('hidden');
  elements.scanResults.classList.add('hidden');
  elements.btnScan.disabled = true;

  try {
    const response = await sendMessage({ action: 'SCAN_NETWORK', data: {} });

    elements.scanProgress.classList.add('hidden');
    elements.btnScan.disabled = false;

    if (response.success && response.data.length > 0) {
      displayScanResults(response.data);
    } else {
      showSetupError('No Yamaha receivers found on the network. Try entering the IP manually.');
    }
  } catch (error) {
    elements.scanProgress.classList.add('hidden');
    elements.btnScan.disabled = false;
    showSetupError('Scan failed: ' + error.message);
  }
}

function displayScanResults(receivers) {
  elements.scanResults.innerHTML = `
    <h3>Found Receivers</h3>
    ${receivers.map(r => `
      <div class="scan-result-item" data-ip="${r.ip}">
        <div class="scan-result-info">
          <span class="scan-result-name">${r.info.model_name || 'Yamaha Receiver'}</span>
          <span class="scan-result-ip">${r.ip}</span>
        </div>
        <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
          <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/>
        </svg>
      </div>
    `).join('')}
  `;

  elements.scanResults.classList.remove('hidden');

  // Add click handlers
  elements.scanResults.querySelectorAll('.scan-result-item').forEach(item => {
    item.addEventListener('click', () => {
      elements.ipInput.value = item.dataset.ip;
      handleConnect();
    });
  });
}

async function handlePowerToggle() {
  const newPower = currentState.status?.power === 'on' ? 'standby' : 'on';
  await sendMessage({ action: 'SET_POWER', data: { power: newPower } });
}

async function handleMuteToggle() {
  const newMute = !currentState.status?.mute;
  await sendMessage({ action: 'SET_MUTE', data: { mute: newMute } });
}

function handleVolumeChange(e) {
  // Update display while dragging
  const percent = parseInt(e.target.value);
  const volume = Math.round((percent / 100) * currentState.maxVolume);
  const db = ((volume - 80) * 0.5).toFixed(1);
  elements.volumeDisplay.textContent = `${db} dB`;
}

async function handleVolumeSet(e) {
  const percent = parseInt(e.target.value);
  const volume = Math.round((percent / 100) * currentState.maxVolume);
  await sendMessage({ action: 'SET_VOLUME', data: { volume } });
}

async function handleVolumeStep(direction) {
  await sendMessage({ action: 'VOLUME_STEP', data: { direction } });
}

async function handleInputChange(e) {
  const input = e.target.value;
  if (input) {
    await sendMessage({ action: 'SET_INPUT', data: { input } });
  }
}

async function handleSceneChange(e) {
  const sceneNum = parseInt(e.target.value);
  if (sceneNum) {
    await sendMessage({ action: 'RECALL_SCENE', data: { sceneNum } });
  }
}

async function handleSoundProgramChange(e) {
  const program = e.target.value;
  if (program) {
    await sendMessage({ action: 'SET_SOUND_PROGRAM', data: { program } });
  }
}

async function handlePlayback(playback) {
  await sendMessage({ action: 'SET_PLAYBACK', data: { playback } });
}

async function handleRefresh() {
  elements.btnRefresh.disabled = true;
  await loadReceiverData();
  elements.btnRefresh.disabled = false;
}

async function handleDisconnect() {
  await sendMessage({ action: 'DISCONNECT' });
  updateState({ isConnected: false, ip: null, status: null });
  showSetupPanel();
}

// ============================================
// DATA LOADING
// ============================================

async function loadReceiverData() {
  try {
    // Load inputs
    const inputsResponse = await sendMessage({ action: 'LIST_INPUTS' });
    if (inputsResponse.success) {
      currentState.inputs = inputsResponse.data;
      populateInputDropdown(inputsResponse.data);
    }

    // Load scenes
    const scenesResponse = await sendMessage({ action: 'LIST_SCENES' });
    if (scenesResponse.success && scenesResponse.data.length > 0) {
      currentState.scenes = scenesResponse.data;
      populateSceneDropdown(scenesResponse.data);
      elements.sceneSection.classList.remove('hidden');
    }

    // Load sound programs
    const programsResponse = await sendMessage({ action: 'LIST_SOUND_PROGRAMS' });
    if (programsResponse.success && programsResponse.data.length > 0) {
      currentState.soundPrograms = programsResponse.data;
      populateSoundProgramDropdown(programsResponse.data);
      elements.soundProgramSection.classList.remove('hidden');
    }

    // Load device info
    const deviceInfoResponse = await sendMessage({ action: 'GET_DEVICE_INFO' });
    if (deviceInfoResponse.success) {
      currentState.deviceInfo = deviceInfoResponse.data;
      updateDeviceInfo(deviceInfoResponse.data);
    }

    // Load features for max volume
    const featuresResponse = await sendMessage({ action: 'GET_FEATURES' });
    if (featuresResponse.success) {
      const mainZone = featuresResponse.data.zone?.find(z => z.id === 'main');
      if (mainZone?.range_step) {
        const volumeRange = mainZone.range_step.find(r => r.id === 'volume');
        if (volumeRange) {
          currentState.maxVolume = volumeRange.max || 161;
        }
      }
    }

    // Get current status
    const statusResponse = await sendMessage({ action: 'GET_STATUS' });
    if (statusResponse.success) {
      currentState.status = statusResponse.data;
      updateStatusUI();
    }

  } catch (error) {
    console.error('Failed to load receiver data:', error);
  }
}

// ============================================
// UI UPDATES
// ============================================

function updateState(newState) {
  currentState = { ...currentState, ...newState };
  updatePanelVisibility();
  updateConnectionStatusBar();
}

function updatePanelVisibility() {
  if (currentState.isConnected) {
    elements.setupPanel.classList.add('hidden');
    elements.controlPanel.classList.remove('hidden');
  } else {
    elements.setupPanel.classList.remove('hidden');
    elements.controlPanel.classList.add('hidden');
  }
  elements.settingsPanel.classList.add('hidden');
}

function updateConnectionStatusBar() {
  const statusBar = elements.connectionStatus;
  const statusText = elements.statusText;

  statusBar.classList.remove('connected', 'disconnected', 'connecting');

  if (currentState.isConnected) {
    statusBar.classList.add('connected');
    statusText.textContent = `Connected to ${currentState.ip}`;
  } else {
    statusBar.classList.add('disconnected');
    statusText.textContent = 'Disconnected';
  }
}

function updateConnectionStatus(status, message) {
  const statusBar = elements.connectionStatus;
  const statusText = elements.statusText;

  statusBar.classList.remove('connected', 'disconnected', 'connecting');
  statusBar.classList.add(status);
  statusText.textContent = message || status;
}

function updateStatusUI() {
  const status = currentState.status;
  if (!status) return;

  // Power button
  if (status.power === 'on') {
    elements.btnPower.classList.add('active');
    elements.btnPower.classList.remove('standby');
  } else {
    elements.btnPower.classList.remove('active');
    elements.btnPower.classList.add('standby');
  }

  // Mute button
  if (status.mute) {
    elements.btnMute.classList.add('muted');
  } else {
    elements.btnMute.classList.remove('muted');
  }

  // Volume
  if (status.volume !== undefined) {
    const percent = Math.round((status.volume / currentState.maxVolume) * 100);
    elements.volumeSlider.value = percent;
    const db = ((status.volume - 80) * 0.5).toFixed(1);
    elements.volumeDisplay.textContent = `${db} dB`;
  }

  // Input
  if (status.input) {
    elements.inputSelect.value = status.input;
  }

  // Sound program
  if (status.sound_program) {
    elements.soundProgramSelect.value = status.sound_program;
  }

  // Check for playback-capable input
  const playbackInputs = ['spotify', 'pandora', 'airplay', 'server', 'net_radio', 'usb', 'bluetooth'];
  const hasPlayback = playbackInputs.some(i => status.input?.toLowerCase().includes(i));

  if (hasPlayback) {
    elements.playbackSection.classList.remove('hidden');
    loadPlayInfo();
  } else {
    elements.playbackSection.classList.add('hidden');
  }
}

async function loadPlayInfo() {
  try {
    const response = await sendMessage({ action: 'GET_PLAY_INFO' });
    if (response.success && response.data) {
      const playInfo = response.data;
      let trackText = '--';

      if (playInfo.artist && playInfo.track) {
        trackText = `${playInfo.artist} - ${playInfo.track}`;
      } else if (playInfo.track) {
        trackText = playInfo.track;
      } else if (playInfo.artist) {
        trackText = playInfo.artist;
      }

      elements.trackInfo.textContent = trackText;

      // Update play/pause button
      if (playInfo.playback === 'play') {
        elements.btnPlayPause.classList.add('playing');
      } else {
        elements.btnPlayPause.classList.remove('playing');
      }
    }
  } catch (error) {
    console.error('Failed to load play info:', error);
  }
}

function populateInputDropdown(inputs) {
  elements.inputSelect.innerHTML = inputs.map(input =>
    `<option value="${input}">${formatInputName(input)}</option>`
  ).join('');
}

function populateSceneDropdown(scenes) {
  elements.sceneSelect.innerHTML =
    '<option value="">Select Scene</option>' +
    scenes.map(scene =>
      `<option value="${scene.num}">${scene.name}</option>`
    ).join('');
}

function populateSoundProgramDropdown(programs) {
  elements.soundProgramSelect.innerHTML =
    '<option value="">Select Program</option>' +
    programs.map(program =>
      `<option value="${program}">${formatProgramName(program)}</option>`
    ).join('');
}

function formatInputName(input) {
  // Convert input IDs to readable names
  const nameMap = {
    'hdmi1': 'HDMI 1',
    'hdmi2': 'HDMI 2',
    'hdmi3': 'HDMI 3',
    'hdmi4': 'HDMI 4',
    'hdmi5': 'HDMI 5',
    'hdmi6': 'HDMI 6',
    'hdmi7': 'HDMI 7',
    'hdmi8': 'HDMI 8',
    'av1': 'AV 1',
    'av2': 'AV 2',
    'av3': 'AV 3',
    'av4': 'AV 4',
    'av5': 'AV 5',
    'av6': 'AV 6',
    'av7': 'AV 7',
    'audio1': 'Audio 1',
    'audio2': 'Audio 2',
    'audio3': 'Audio 3',
    'audio4': 'Audio 4',
    'audio5': 'Audio 5',
    'phono': 'Phono',
    'tuner': 'Tuner',
    'usb': 'USB',
    'bluetooth': 'Bluetooth',
    'airplay': 'AirPlay',
    'spotify': 'Spotify',
    'pandora': 'Pandora',
    'server': 'Media Server',
    'net_radio': 'Net Radio',
    'optical1': 'Optical 1',
    'optical2': 'Optical 2',
    'coaxial1': 'Coaxial 1',
    'coaxial2': 'Coaxial 2',
    'multi_ch': 'Multi Channel',
    'cd': 'CD'
  };

  return nameMap[input.toLowerCase()] || input.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatProgramName(program) {
  return program
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function updateDeviceInfo(info) {
  if (info.model_name) {
    elements.deviceName.textContent = info.model_name;
  }
  if (currentState.ip) {
    elements.deviceIp.textContent = currentState.ip;
  }

  // Update settings panel
  elements.settingsIp.textContent = currentState.ip || 'Not configured';
  elements.settingsModel.textContent = info.model_name || '--';
  elements.settingsFirmware.textContent = info.system_version || '--';
}

// ============================================
// PANEL NAVIGATION
// ============================================

function showSetupPanel() {
  elements.setupPanel.classList.remove('hidden');
  elements.controlPanel.classList.add('hidden');
  elements.settingsPanel.classList.add('hidden');
}

function showControlPanel() {
  elements.setupPanel.classList.add('hidden');
  elements.controlPanel.classList.remove('hidden');
  elements.settingsPanel.classList.add('hidden');
}

function showSettingsPanel() {
  elements.setupPanel.classList.add('hidden');
  elements.controlPanel.classList.add('hidden');
  elements.settingsPanel.classList.remove('hidden');

  // Update settings info
  elements.settingsIp.textContent = currentState.ip || 'Not configured';
  if (currentState.deviceInfo) {
    elements.settingsModel.textContent = currentState.deviceInfo.model_name || '--';
    elements.settingsFirmware.textContent = currentState.deviceInfo.system_version || '--';
  }
}

// ============================================
// HELPERS
// ============================================

function showSetupError(message) {
  elements.setupError.textContent = message;
  elements.setupError.classList.remove('hidden');
}

function hideSetupError() {
  elements.setupError.classList.add('hidden');
}

function setConnecting(connecting) {
  elements.btnConnect.disabled = connecting;
  elements.btnConnect.textContent = connecting ? 'Connecting...' : 'Connect';

  if (connecting) {
    updateConnectionStatus('connecting', 'Connecting...');
  }
}

function sendMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, response => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

// ============================================
// KEYBOARD SHORTCUTS
// ============================================

document.addEventListener('keydown', (e) => {
  if (!currentState.isConnected) return;

  // Don't handle shortcuts when typing in input fields
  if (e.target.tagName === 'INPUT') return;

  switch (e.key) {
    case 'ArrowUp':
      e.preventDefault();
      handleVolumeStep('up');
      break;
    case 'ArrowDown':
      e.preventDefault();
      handleVolumeStep('down');
      break;
    case 'm':
    case 'M':
      e.preventDefault();
      handleMuteToggle();
      break;
    case 'p':
    case 'P':
      e.preventDefault();
      handlePowerToggle();
      break;
    case ' ':
      e.preventDefault();
      if (!elements.playbackSection.classList.contains('hidden')) {
        handlePlayback('play_pause');
      }
      break;
  }
});
