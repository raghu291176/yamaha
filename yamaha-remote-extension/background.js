/**
 * Yamaha Remote - Background Service Worker
 *
 * This service worker handles:
 * - Polling the receiver status every 2 seconds
 * - Proxying API requests to avoid CORS issues
 * - Managing connection state and settings
 */

// Import the Yamaha API library
importScripts('yamahaAPI.js');

// Reference to the API (set by yamahaAPI.js on self.YamahaAPI)
const YamahaAPI = self.YamahaAPI;

// ============================================
// STATE MANAGEMENT
// ============================================

let pollingInterval = null;
let currentIP = null;
let isConnected = false;
let lastStatus = null;
let popupPort = null;

const POLLING_INTERVAL = 2000; // 2 seconds
const STORAGE_KEY_IP = 'yamaha_receiver_ip';
const STORAGE_KEY_SETTINGS = 'yamaha_settings';

// ============================================
// INITIALIZATION
// ============================================

// Load saved IP on startup
chrome.storage.local.get([STORAGE_KEY_IP, STORAGE_KEY_SETTINGS], (result) => {
  if (result[STORAGE_KEY_IP]) {
    currentIP = result[STORAGE_KEY_IP];
    console.log('[Yamaha Remote] Loaded saved IP:', currentIP);
    startPolling();
  }
});

// ============================================
// MESSAGE HANDLING
// ============================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch(error => {
      console.error('[Yamaha Remote] Message handling error:', error);
      sendResponse({ success: false, error: error.message });
    });
  return true; // Keep the message channel open for async response
});

// Handle long-lived connections from popup
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'yamaha-popup') {
    popupPort = port;
    console.log('[Yamaha Remote] Popup connected');

    // Send current state immediately
    if (lastStatus) {
      port.postMessage({
        type: 'STATUS_UPDATE',
        data: lastStatus,
        isConnected,
        ip: currentIP
      });
    }

    port.onDisconnect.addListener(() => {
      console.log('[Yamaha Remote] Popup disconnected');
      popupPort = null;
    });

    port.onMessage.addListener((message) => {
      handleMessage(message, { port })
        .then(response => port.postMessage({ type: 'RESPONSE', id: message.id, ...response }))
        .catch(error => port.postMessage({ type: 'RESPONSE', id: message.id, success: false, error: error.message }));
    });
  }
});

async function handleMessage(message, sender) {
  const { action, data } = message;

  switch (action) {
    case 'GET_STATE':
      return {
        success: true,
        data: {
          ip: currentIP,
          isConnected,
          status: lastStatus
        }
      };

    case 'SET_IP':
      return await setReceiverIP(data.ip);

    case 'TEST_CONNECTION':
      return await testReceiverConnection(data.ip);

    case 'SCAN_NETWORK':
      return await scanNetwork(data.subnet);

    case 'GET_STATUS':
      return await getReceiverStatus();

    case 'SET_POWER':
      return await apiCall(() => YamahaAPI.setPower(currentIP, data.power));

    case 'SET_VOLUME':
      return await apiCall(() => YamahaAPI.setVolume(currentIP, data.volume));

    case 'VOLUME_STEP':
      return await apiCall(() => YamahaAPI.volumeStep(currentIP, data.direction));

    case 'SET_MUTE':
      return await apiCall(() => YamahaAPI.setMute(currentIP, data.mute));

    case 'SET_INPUT':
      return await apiCall(() => YamahaAPI.setInput(currentIP, data.input));

    case 'RECALL_SCENE':
      return await apiCall(() => YamahaAPI.recallScene(currentIP, data.sceneNum));

    case 'SET_SOUND_PROGRAM':
      return await apiCall(() => YamahaAPI.setSoundProgram(currentIP, data.program));

    case 'GET_FEATURES':
      return await apiCall(() => YamahaAPI.getFeatures(currentIP));

    case 'GET_DEVICE_INFO':
      return await apiCall(() => YamahaAPI.getDeviceInfo(currentIP));

    case 'LIST_INPUTS':
      return await apiCall(() => YamahaAPI.listInputs(currentIP));

    case 'LIST_SCENES':
      return await apiCall(() => YamahaAPI.listScenes(currentIP));

    case 'LIST_SOUND_PROGRAMS':
      return await apiCall(() => YamahaAPI.listSoundPrograms(currentIP));

    case 'SET_PLAYBACK':
      return await apiCall(() => YamahaAPI.setPlayback(currentIP, data.playback));

    case 'GET_PLAY_INFO':
      return await apiCall(() => YamahaAPI.getPlayInfo(currentIP));

    case 'DISCONNECT':
      return disconnectReceiver();

    case 'START_POLLING':
      startPolling();
      return { success: true };

    case 'STOP_POLLING':
      stopPolling();
      return { success: true };

    default:
      return { success: false, error: `Unknown action: ${action}` };
  }
}

// ============================================
// API WRAPPER
// ============================================

async function apiCall(fn) {
  if (!currentIP) {
    return { success: false, error: 'No receiver IP configured' };
  }

  try {
    const result = await fn();
    return { success: true, data: result };
  } catch (error) {
    console.error('[Yamaha Remote] API call failed:', error);
    return { success: false, error: error.message };
  }
}

// ============================================
// CONNECTION MANAGEMENT
// ============================================

async function setReceiverIP(ip) {
  try {
    // Test the connection first
    const info = await YamahaAPI.testConnection(ip);

    // Save the IP
    currentIP = ip;
    await chrome.storage.local.set({ [STORAGE_KEY_IP]: ip });

    isConnected = true;

    // Start polling
    startPolling();

    // Fetch initial data
    await getReceiverStatus();

    return {
      success: true,
      data: {
        ip,
        deviceInfo: info
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function testReceiverConnection(ip) {
  try {
    const info = await YamahaAPI.testConnection(ip);
    return { success: true, data: info };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

function disconnectReceiver() {
  stopPolling();
  currentIP = null;
  isConnected = false;
  lastStatus = null;
  chrome.storage.local.remove(STORAGE_KEY_IP);
  broadcastUpdate({ type: 'DISCONNECTED' });
  return { success: true };
}

// ============================================
// NETWORK SCANNING
// ============================================

async function scanNetwork(subnet) {
  if (!subnet) {
    // Try to detect subnet from common ranges
    const commonSubnets = ['192.168.1', '192.168.0', '10.0.0', '172.16.0'];

    for (const sub of commonSubnets) {
      broadcastUpdate({
        type: 'SCAN_PROGRESS',
        message: `Scanning ${sub}.x...`
      });

      const receivers = await YamahaAPI.scanForReceivers(sub, 1, 50);
      if (receivers.length > 0) {
        return { success: true, data: receivers };
      }
    }

    return { success: true, data: [] };
  }

  const receivers = await YamahaAPI.scanForReceivers(subnet, 1, 254);
  return { success: true, data: receivers };
}

// ============================================
// POLLING
// ============================================

function startPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval);
  }

  if (!currentIP) {
    console.log('[Yamaha Remote] Cannot start polling - no IP configured');
    return;
  }

  console.log('[Yamaha Remote] Starting status polling');

  // Poll immediately
  pollStatus();

  // Then poll at regular intervals
  pollingInterval = setInterval(pollStatus, POLLING_INTERVAL);
}

function stopPolling() {
  if (pollingInterval) {
    console.log('[Yamaha Remote] Stopping status polling');
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}

async function pollStatus() {
  if (!currentIP) {
    stopPolling();
    return;
  }

  try {
    const status = await YamahaAPI.getStatus(currentIP);

    if (status.response_code === 0) {
      isConnected = true;
      lastStatus = status;

      broadcastUpdate({
        type: 'STATUS_UPDATE',
        data: status,
        isConnected: true,
        ip: currentIP
      });
    } else {
      handleConnectionError('Invalid response from receiver');
    }
  } catch (error) {
    handleConnectionError(error.message);
  }
}

function handleConnectionError(errorMessage) {
  console.error('[Yamaha Remote] Polling error:', errorMessage);

  if (isConnected) {
    isConnected = false;
    broadcastUpdate({
      type: 'CONNECTION_ERROR',
      error: errorMessage,
      isConnected: false
    });
  }
}

async function getReceiverStatus() {
  if (!currentIP) {
    return { success: false, error: 'No receiver IP configured' };
  }

  try {
    const status = await YamahaAPI.getStatus(currentIP);
    lastStatus = status;
    isConnected = true;

    return { success: true, data: status };
  } catch (error) {
    isConnected = false;
    return { success: false, error: error.message };
  }
}

// ============================================
// BROADCAST UPDATES
// ============================================

function broadcastUpdate(message) {
  // Send to connected popup
  if (popupPort) {
    try {
      popupPort.postMessage(message);
    } catch (e) {
      console.log('[Yamaha Remote] Could not send to popup:', e);
      popupPort = null;
    }
  }

  // Also send via runtime message for any other listeners
  chrome.runtime.sendMessage(message).catch(() => {
    // Ignore - no listeners
  });
}

// ============================================
// KEEP SERVICE WORKER ALIVE
// ============================================

// Service workers can be terminated by Chrome after inactivity
// This keeps it alive while polling is active
chrome.alarms.create('keepAlive', { periodInMinutes: 0.5 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'keepAlive') {
    console.log('[Yamaha Remote] Keep-alive ping');
    if (currentIP && !pollingInterval) {
      // Restart polling if it was stopped
      startPolling();
    }
  }
});

console.log('[Yamaha Remote] Background service worker initialized');
