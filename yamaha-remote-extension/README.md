# Yamaha Remote - Chrome Extension

A browser-based remote control for Yamaha receivers using the Yamaha Extended Control (YXC) API over your local network.

## Features

- **Power Control** - Turn your receiver on/off
- **Volume Control** - Adjust volume with slider or buttons
- **Mute Toggle** - Quick mute/unmute
- **Input Selection** - Switch between HDMI, audio, streaming sources
- **Scene Selection** - Recall saved scenes
- **Sound Programs** - Change DSP/surround modes
- **Playback Controls** - Play/pause/skip for streaming sources
- **Auto-Discovery** - Scan your network for Yamaha receivers
- **Real-time Updates** - Status polling every 2 seconds
- **Keyboard Shortcuts** - Control with arrow keys, M for mute, P for power

## Installation

### Step 1: Download/Clone the Extension

```bash
git clone <repository-url>
# or download and extract the ZIP file
```

### Step 2: Load the Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** using the toggle in the top-right corner
3. Click **Load unpacked**
4. Select the `yamaha-remote-extension` folder
5. The extension icon will appear in your toolbar

### Step 3: Configure Your Receiver

1. Click the Yamaha Remote extension icon in your toolbar
2. Either:
   - Enter your receiver's IP address manually, OR
   - Click "Auto-Discover Receiver" to scan your network
3. Click **Connect**

## Finding Your Receiver's IP Address

### Method 1: Check your router's admin panel
Most routers show connected devices with their IP addresses.

### Method 2: Use the receiver's front panel
On most Yamaha receivers:
1. Press the **SETUP** button on the remote
2. Navigate to **Network** > **Network Info** (or similar)
3. The IP address will be displayed

### Method 3: Use the Yamaha app
If you have the Yamaha MusicCast app installed, it can show your receiver's IP address in the device settings.

## Usage

### Main Controls

| Control | Description |
|---------|-------------|
| **Power Button** | Toggle receiver on/standby |
| **Mute Button** | Toggle audio mute |
| **Volume Slider** | Drag to set volume (displays dB) |
| **+/- Buttons** | Step volume up/down |
| **Input Dropdown** | Select input source |
| **Scene Dropdown** | Recall a saved scene |
| **Sound Program** | Change DSP/surround mode |

### Playback Controls
When using streaming inputs (Spotify, AirPlay, Bluetooth, etc.), playback controls appear:
- Previous track
- Play/Pause
- Next track

### Keyboard Shortcuts
When the popup is open:
- **Arrow Up** - Volume up
- **Arrow Down** - Volume down
- **M** - Toggle mute
- **P** - Toggle power
- **Space** - Play/Pause (when playback controls visible)

## CORS Considerations

The Yamaha YXC API doesn't include CORS headers in its responses. This extension handles this by:

1. **Using the Background Service Worker** - All API calls are made from the background script, which isn't subject to CORS restrictions
2. **Message Passing** - The popup communicates with the background via Chrome's messaging API

No additional configuration is needed on your receiver.

## Supported Receivers

This extension works with Yamaha receivers that support the Yamaha Extended Control (YXC) API, including:

- Yamaha RX-V series (RX-V685, RX-V785, RX-V1085, RX-V2085, RX-V3085, etc.)
- Yamaha RX-A series (RX-A780, RX-A880, RX-A1080, RX-A2080, RX-A3080, etc.)
- Yamaha AVENTAGE series
- Yamaha MusicCast compatible receivers
- Yamaha TSR series
- Yamaha HTR series
- Other Yamaha AV receivers with network connectivity (2015+)

## Troubleshooting

### "Connection failed" or "Receiver not responding"
- Verify the IP address is correct
- Ensure your computer is on the same network as the receiver
- Check that the receiver is powered on (even in standby)
- Try pinging the IP address: `ping 192.168.1.xxx`

### "Auto-discovery found nothing"
- Network discovery scans common subnets (192.168.1.x, 192.168.0.x, etc.)
- If your network uses a different subnet, enter the IP manually
- Some routers block discovery traffic between devices

### Volume slider doesn't work
- Some receivers have volume limits configured
- Check if the receiver is in a mode that disables volume control

### Input list is empty or shows "Loading..."
- Click the Refresh button
- Disconnect and reconnect to the receiver
- Check if the receiver firmware is up to date

### Extension icon is grayed out
- Make sure the extension is enabled in `chrome://extensions/`
- Try reloading the extension

## API Reference

The extension uses the Yamaha Extended Control API v1. Key endpoints:

| Endpoint | Description |
|----------|-------------|
| `/system/getDeviceInfo` | Get receiver model and info |
| `/system/getFeatures` | Get available inputs, zones, features |
| `/main/getStatus` | Get current power, volume, input, mute |
| `/main/setPower?power=on\|standby` | Set power state |
| `/main/setVolume?volume=0-161` | Set volume level |
| `/main/setMute?enable=true\|false` | Set mute state |
| `/main/setInput?input=xxx` | Set input source |
| `/main/recallScene?num=1-12` | Recall a scene |
| `/netusb/getPlayInfo` | Get playback info |
| `/netusb/setPlayback?playback=xxx` | Control playback |

## File Structure

```
yamaha-remote-extension/
├── manifest.json      # Extension manifest (Manifest V3)
├── popup.html         # Extension popup UI
├── popup.css          # Popup styles
├── popup.js           # Popup logic and event handling
├── background.js      # Service worker for polling and API calls
├── yamahaAPI.js       # Yamaha YXC API wrapper
├── icons/
│   ├── icon16.png     # 16x16 icon
│   ├── icon32.png     # 32x32 icon
│   ├── icon48.png     # 48x48 icon
│   └── icon128.png    # 128x128 icon
└── README.md          # This file
```

## Development

### Building from source
No build step required - the extension runs directly from source.

### Modifying the code
1. Make your changes
2. Go to `chrome://extensions/`
3. Click the refresh icon on the Yamaha Remote extension
4. Click the extension icon to test

### Adding new features
- API calls go in `yamahaAPI.js`
- Message handlers go in `background.js`
- UI updates go in `popup.js` and `popup.html`

## License

MIT License - feel free to modify and distribute.

## Acknowledgments

- Yamaha Extended Control API documentation
- Chrome Extensions Manifest V3 documentation
