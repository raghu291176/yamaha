/**
 * Yamaha Extended Control (YXC) API Wrapper
 *
 * This module provides functions to interact with Yamaha receivers
 * using the YXC API over HTTP.
 *
 * API Documentation: https://github.com/rsc-dev/pyyamahaapi
 * Base URL format: http://{IP}/YamahaExtendedControl/v1/{zone}/{command}
 */

const YXC_BASE_PATH = '/YamahaExtendedControl/v1';
const DEFAULT_ZONE = 'main';
const REQUEST_TIMEOUT = 5000; // 5 seconds

/**
 * Makes a request to the Yamaha receiver
 * @param {string} ip - Receiver IP address
 * @param {string} endpoint - API endpoint path
 * @param {object} options - Additional fetch options
 * @returns {Promise<object>} - JSON response from receiver
 */
async function makeRequest(ip, endpoint, options = {}) {
  const url = `http://${ip}${YXC_BASE_PATH}${endpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      ...options
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Request timeout - receiver not responding');
    }
    throw error;
  }
}

// ============================================
// SYSTEM FUNCTIONS
// ============================================

/**
 * Get device information
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Device info including model, version, etc.
 */
export async function getDeviceInfo(ip) {
  return makeRequest(ip, '/system/getDeviceInfo');
}

/**
 * Get available features of the receiver
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Available features, inputs, and zones
 */
export async function getFeatures(ip) {
  return makeRequest(ip, '/system/getFeatures');
}

/**
 * Get network status
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Network configuration details
 */
export async function getNetworkStatus(ip) {
  return makeRequest(ip, '/system/getNetworkStatus');
}

/**
 * Get function status (sleep timer, etc.)
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Function status
 */
export async function getFuncStatus(ip) {
  return makeRequest(ip, '/system/getFuncStatus');
}

// ============================================
// ZONE CONTROL FUNCTIONS (Main Zone)
// ============================================

/**
 * Get current status of the main zone
 * @param {string} ip - Receiver IP address
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Current status including power, volume, input, mute
 */
export async function getStatus(ip, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/getStatus`);
}

/**
 * Set power state
 * @param {string} ip - Receiver IP address
 * @param {string} power - Power state: 'on', 'standby', or 'toggle'
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setPower(ip, power, zone = DEFAULT_ZONE) {
  const validPowers = ['on', 'standby', 'toggle'];
  if (!validPowers.includes(power)) {
    throw new Error(`Invalid power state: ${power}. Must be one of: ${validPowers.join(', ')}`);
  }
  return makeRequest(ip, `/${zone}/setPower?power=${power}`);
}

/**
 * Set volume level
 * @param {string} ip - Receiver IP address
 * @param {number} volume - Volume level (0-161 for most receivers, maps to -80.0dB to +16.5dB)
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setVolume(ip, volume, zone = DEFAULT_ZONE) {
  const vol = Math.max(0, Math.min(161, Math.round(volume)));
  return makeRequest(ip, `/${zone}/setVolume?volume=${vol}`);
}

/**
 * Increase or decrease volume by step
 * @param {string} ip - Receiver IP address
 * @param {string} direction - 'up' or 'down'
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function volumeStep(ip, direction, zone = DEFAULT_ZONE) {
  if (direction !== 'up' && direction !== 'down') {
    throw new Error('Direction must be "up" or "down"');
  }
  return makeRequest(ip, `/${zone}/setVolume?volume=${direction}`);
}

/**
 * Set mute state
 * @param {string} ip - Receiver IP address
 * @param {boolean} mute - True to mute, false to unmute
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setMute(ip, mute, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/setMute?enable=${mute}`);
}

/**
 * Set input source
 * @param {string} ip - Receiver IP address
 * @param {string} input - Input ID (e.g., 'hdmi1', 'spotify', 'tuner')
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setInput(ip, input, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/setInput?input=${encodeURIComponent(input)}`);
}

/**
 * Set sound program / DSP mode
 * @param {string} ip - Receiver IP address
 * @param {string} program - Sound program name
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setSoundProgram(ip, program, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/setSoundProgram?program=${encodeURIComponent(program)}`);
}

/**
 * Recall a scene
 * @param {string} ip - Receiver IP address
 * @param {number} sceneNum - Scene number (1-12 typically)
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function recallScene(ip, sceneNum, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/recallScene?num=${sceneNum}`);
}

/**
 * Set sleep timer
 * @param {string} ip - Receiver IP address
 * @param {number} minutes - Sleep timer in minutes (0 = off, 30, 60, 90, 120)
 * @param {string} zone - Zone name (default: 'main')
 * @returns {Promise<object>} - Response code
 */
export async function setSleep(ip, minutes, zone = DEFAULT_ZONE) {
  return makeRequest(ip, `/${zone}/setSleep?sleep=${minutes}`);
}

// ============================================
// INPUT LISTING FUNCTIONS
// ============================================

/**
 * Get list of available inputs from features
 * @param {string} ip - Receiver IP address
 * @returns {Promise<Array>} - Array of input objects with id, name, etc.
 */
export async function listInputs(ip) {
  const features = await getFeatures(ip);

  if (features.response_code !== 0) {
    throw new Error('Failed to get features from receiver');
  }

  // Extract inputs from the main zone
  const mainZone = features.zone?.find(z => z.id === 'main');
  if (!mainZone || !mainZone.input_list) {
    throw new Error('No inputs found in receiver features');
  }

  return mainZone.input_list;
}

/**
 * Get list of available sound programs
 * @param {string} ip - Receiver IP address
 * @returns {Promise<Array>} - Array of sound program names
 */
export async function listSoundPrograms(ip) {
  const features = await getFeatures(ip);

  if (features.response_code !== 0) {
    throw new Error('Failed to get features from receiver');
  }

  const mainZone = features.zone?.find(z => z.id === 'main');
  if (!mainZone || !mainZone.sound_program_list) {
    return [];
  }

  return mainZone.sound_program_list;
}

/**
 * Get list of available scenes
 * @param {string} ip - Receiver IP address
 * @returns {Promise<Array>} - Array of scene objects
 */
export async function listScenes(ip) {
  const features = await getFeatures(ip);

  if (features.response_code !== 0) {
    throw new Error('Failed to get features from receiver');
  }

  const mainZone = features.zone?.find(z => z.id === 'main');
  if (!mainZone || !mainZone.scene_num) {
    return [];
  }

  // Create scene list from 1 to scene_num
  const scenes = [];
  for (let i = 1; i <= mainZone.scene_num; i++) {
    scenes.push({ num: i, name: `Scene ${i}` });
  }

  return scenes;
}

/**
 * Get list of available zones
 * @param {string} ip - Receiver IP address
 * @returns {Promise<Array>} - Array of zone objects
 */
export async function listZones(ip) {
  const features = await getFeatures(ip);

  if (features.response_code !== 0) {
    throw new Error('Failed to get features from receiver');
  }

  return features.zone || [];
}

// ============================================
// PLAYBACK CONTROL FUNCTIONS
// ============================================

/**
 * Get playback info for network sources
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Current playback information
 */
export async function getPlayInfo(ip) {
  return makeRequest(ip, '/netusb/getPlayInfo');
}

/**
 * Control playback (play, pause, stop, etc.)
 * @param {string} ip - Receiver IP address
 * @param {string} playback - Playback command: 'play', 'stop', 'pause', 'play_pause',
 *                            'previous', 'next', 'fast_reverse_start', 'fast_reverse_end',
 *                            'fast_forward_start', 'fast_forward_end'
 * @returns {Promise<object>} - Response code
 */
export async function setPlayback(ip, playback) {
  const validCommands = [
    'play', 'stop', 'pause', 'play_pause',
    'previous', 'next',
    'fast_reverse_start', 'fast_reverse_end',
    'fast_forward_start', 'fast_forward_end'
  ];

  if (!validCommands.includes(playback)) {
    throw new Error(`Invalid playback command: ${playback}`);
  }

  return makeRequest(ip, `/netusb/setPlayback?playback=${playback}`);
}

/**
 * Toggle repeat mode
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Response code
 */
export async function toggleRepeat(ip) {
  return makeRequest(ip, '/netusb/toggleRepeat');
}

/**
 * Toggle shuffle mode
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Response code
 */
export async function toggleShuffle(ip) {
  return makeRequest(ip, '/netusb/toggleShuffle');
}

// ============================================
// TUNER FUNCTIONS
// ============================================

/**
 * Get tuner preset info
 * @param {string} ip - Receiver IP address
 * @param {string} band - Band type: 'am', 'fm', 'dab'
 * @returns {Promise<object>} - Preset information
 */
export async function getTunerPresetInfo(ip, band = 'fm') {
  return makeRequest(ip, `/tuner/getPresetInfo?band=${band}`);
}

/**
 * Get current tuner play info
 * @param {string} ip - Receiver IP address
 * @returns {Promise<object>} - Current tuner information
 */
export async function getTunerPlayInfo(ip) {
  return makeRequest(ip, '/tuner/getPlayInfo');
}

/**
 * Set tuner frequency
 * @param {string} ip - Receiver IP address
 * @param {string} band - Band type: 'am' or 'fm'
 * @param {number} frequency - Frequency in kHz for AM, MHz*1000 for FM
 * @returns {Promise<object>} - Response code
 */
export async function setTunerFreq(ip, band, frequency) {
  return makeRequest(ip, `/tuner/setFreq?band=${band}&tuning=direct&num=${frequency}`);
}

/**
 * Recall tuner preset
 * @param {string} ip - Receiver IP address
 * @param {string} band - Band type: 'am', 'fm', 'dab'
 * @param {number} num - Preset number
 * @returns {Promise<object>} - Response code
 */
export async function recallTunerPreset(ip, band, num) {
  return makeRequest(ip, `/tuner/recallPreset?zone=main&band=${band}&num=${num}`);
}

// ============================================
// DISCOVERY FUNCTIONS
// ============================================

/**
 * Test connection to a Yamaha receiver
 * @param {string} ip - IP address to test
 * @returns {Promise<object>} - Device info if successful, throws error otherwise
 */
export async function testConnection(ip) {
  try {
    const info = await getDeviceInfo(ip);
    if (info.response_code !== 0) {
      throw new Error('Invalid response from receiver');
    }
    return info;
  } catch (error) {
    throw new Error(`Cannot connect to receiver at ${ip}: ${error.message}`);
  }
}

/**
 * Scan a range of IPs for Yamaha receivers
 * Note: This is a basic scan and may take time. For better discovery,
 * consider using SSDP/UPnP which requires native messaging or a local app.
 * @param {string} subnet - Subnet base (e.g., '192.168.1')
 * @param {number} start - Start of IP range (default: 1)
 * @param {number} end - End of IP range (default: 254)
 * @returns {Promise<Array>} - Array of discovered receivers
 */
export async function scanForReceivers(subnet, start = 1, end = 254) {
  const receivers = [];
  const scanPromises = [];

  for (let i = start; i <= end; i++) {
    const ip = `${subnet}.${i}`;
    scanPromises.push(
      testConnection(ip)
        .then(info => {
          receivers.push({ ip, info });
        })
        .catch(() => {
          // Ignore - IP doesn't have a Yamaha receiver
        })
    );
  }

  // Run scans in batches to avoid overwhelming the network
  const batchSize = 20;
  for (let i = 0; i < scanPromises.length; i += batchSize) {
    await Promise.all(scanPromises.slice(i, i + batchSize));
  }

  return receivers;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Convert raw volume value to dB
 * Yamaha uses a scale where 161 = +16.5dB, 80 = -0.0dB, 0 = -80.0dB
 * @param {number} volume - Raw volume value (0-161)
 * @returns {number} - Volume in dB
 */
export function volumeToDb(volume) {
  return (volume - 80) * 0.5;
}

/**
 * Convert dB to raw volume value
 * @param {number} db - Volume in dB (-80.0 to +16.5)
 * @returns {number} - Raw volume value (0-161)
 */
export function dbToVolume(db) {
  return Math.round((db * 2) + 80);
}

/**
 * Convert volume to percentage (0-100)
 * @param {number} volume - Raw volume value (0-161)
 * @param {number} maxVolume - Maximum volume value (default: 161)
 * @returns {number} - Percentage (0-100)
 */
export function volumeToPercent(volume, maxVolume = 161) {
  return Math.round((volume / maxVolume) * 100);
}

/**
 * Convert percentage to raw volume
 * @param {number} percent - Percentage (0-100)
 * @param {number} maxVolume - Maximum volume value (default: 161)
 * @returns {number} - Raw volume value
 */
export function percentToVolume(percent, maxVolume = 161) {
  return Math.round((percent / 100) * maxVolume);
}

// Export all functions as a default object for non-module usage
export default {
  // System
  getDeviceInfo,
  getFeatures,
  getNetworkStatus,
  getFuncStatus,

  // Zone control
  getStatus,
  setPower,
  setVolume,
  volumeStep,
  setMute,
  setInput,
  setSoundProgram,
  recallScene,
  setSleep,

  // Listings
  listInputs,
  listSoundPrograms,
  listScenes,
  listZones,

  // Playback
  getPlayInfo,
  setPlayback,
  toggleRepeat,
  toggleShuffle,

  // Tuner
  getTunerPresetInfo,
  getTunerPlayInfo,
  setTunerFreq,
  recallTunerPreset,

  // Discovery
  testConnection,
  scanForReceivers,

  // Utilities
  volumeToDb,
  dbToVolume,
  volumeToPercent,
  percentToVolume
};
