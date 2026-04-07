# SimRate Control

A standalone desktop application for controlling simulation rate in Microsoft Flight Simulator 2024.

## Features

- **Real-time sim rate display** - Shows current simulation speed
- **Quick rate buttons** - Set sim rate from ¼x to 16x with one click
- **Local & Zulu time display** - Always know the in-sim time
- **Always-on-top overlay** - Compact overlay shows sim rate while flying
- **Event-based updates** - No polling, instant sync with simulator

## Requirements

- Microsoft Flight Simulator 2024
- Windows 10/11 (64-bit)

## Installation

1. Download `SimRateControl-x.x.x-win.exe` from [flightsim.to](https://flightsim.to)
2. Run the executable - no installation needed
3. Start MSFS 2024
4. The app will automatically connect to the simulator

## Usage

### Main Window
- View local and zulu time
- Click rate buttons (¼x, ½x, 1x, 2x, 4x, 8x, 16x) to change sim rate
- Toggle the overlay on/off

### Overlay
- Shows current sim rate in top-left corner of screen
- Only visible when sim rate is not 1x
- Transparent and click-through

### System Tray
- Right-click tray icon for quick options
- Enable/disable overlay
- Check connection status

## Development

### Prerequisites
- Node.js 18+
- npm

### Setup
```bash
npm install
```

### Run in development
```bash
npm start
```

### Build executable
```bash
npm run build:win
```

Output will be in `dist/` folder.

## Technical Details

- Built with Electron
- Uses `node-simconnect` for direct SimConnect communication
- Event-based architecture - no polling
- Single process handles both UI and overlay

## License

MIT
