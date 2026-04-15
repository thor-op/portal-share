# Portal Share

A secure peer-to-peer file transfer application built with WebRTC, featuring a retro-futuristic Y2K aesthetic.

## Features

- **Secure P2P Transfer**: End-to-end encrypted file transfers using WebRTC
- **Bulk File Upload**: Select and transfer multiple files at once
- **Folder Upload Support**: Upload entire directories with folder structure preserved
- **File Previews**: Visual thumbnails for images and file type icons
- **QR Code Sharing**: Generate QR codes for easy mobile device connection
- **Transfer Management**:
  - Individual file progress bars
  - Real-time transfer speed indicator (MB/s)
  - Estimated time remaining (ETA)
  - Progress persistence across page refreshes
- **Auto-Download**: Files download automatically on receiver side
- **Desktop Notifications**: Get notified when transfers complete
- **Y2K Aesthetic**: Retro-futuristic design with custom fonts and pixelated UI elements

## Tech Stack

- **Frontend**: React 19, TypeScript
- **Styling**: Tailwind CSS v4 with custom Y2K theme
- **P2P**: WebRTC for direct peer-to-peer connections
- **Signaling**: WebSocket for peer discovery
- **Encryption**: Web Crypto API for end-to-end encryption
- **Server**: Express.js with Vite for development

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd portal
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:3000`

## Usage

### Sending Files

1. Click "Select Files" to choose multiple files or "Select Folder" for directories
2. Drag and drop files directly onto the upload area
3. Share the secure link or QR code with the recipient
4. Wait for peer connection
5. Click "INITIATE SEQUENCE" to start transfer

### Receiving Files

1. Open the shared link or scan the QR code
2. Wait for sender to initiate transfer
3. Files download automatically when complete

## Design

Portal Share features a distinctive Y2K aesthetic with:
- Custom fonts: IntraNet (display) and y-1999-k-sans (body)
- Pixelated UI elements and checkerboard patterns
- Animated marquees and retro terminal styling
- Custom Y2K-styled scrollbar
- Green accent colors (#0f0) for that classic cyberpunk feel

## License

This project is licensed under the GNU General Public License v3.0. See the [LICENSE](LICENSE) file for details.
