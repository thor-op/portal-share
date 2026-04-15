import React, { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { generateKey, exportKey, importKey } from './lib/crypto';
import { useWebRTC } from './hooks/useWebRTC';
import { QRCodeSVG } from 'qrcode.react';

export default function App() {
  const [isInitiator, setIsInitiator] = useState(true);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [shareLink, setShareLink] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [time, setTime] = useState<string>('');
  const [showQR, setShowQR] = useState(false);
  const [transferSpeed, setTransferSpeed] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [fileProgress, setFileProgress] = useState<Record<string, number>>({});
  const logsEndRef = useRef<HTMLDivElement>(null);

  const {
    connectionState,
    transferState,
    progress,
    receivedFile,
    logs,
    sendFile
  } = useWebRTC(roomId, encryptionKey, isInitiator);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setTime(now.toLocaleTimeString('en-US', { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  useEffect(() => {
    const init = async () => {
      const hash = window.location.hash.substring(1);
      if (hash) {
        setIsInitiator(false);
        const [room, keyBase64] = hash.split('_');
        if (room && keyBase64) {
          setRoomId(room);
          try {
            const key = await importKey(keyBase64);
            setEncryptionKey(key);
          } catch (err) {
            console.error("Invalid key in URL", err);
          }
        }
      } else {
        setIsInitiator(true);
        const newRoomId = uuidv4();
        setRoomId(newRoomId);
        const key = await generateKey();
        setEncryptionKey(key);
        const keyBase64 = await exportKey(key);
        const link = `${window.location.origin}${window.location.pathname}#${newRoomId}_${keyBase64}`;
        setShareLink(link);
      }
    };
    init();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFiles(Array.from(e.dataTransfer.files));
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const handleStartTransfer = () => {
    if (selectedFiles && selectedFiles.length > 0) {
      selectedFiles.forEach(file => sendFile(file));
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = () => {
    if (receivedFile) {
      const url = URL.createObjectURL(receivedFile.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = receivedFile.metadata.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  // Auto-download on receiver side
  useEffect(() => {
    if (receivedFile && transferState === 'completed') {
      downloadFile();
      // Desktop notification
      if (Notification.permission === 'granted') {
        new Notification('PORTAL - File Received', {
          body: `${receivedFile.metadata.name} has been downloaded automatically`,
          icon: '/favicon.ico'
        });
      }
    }
  }, [receivedFile, transferState]);

  // Request notification permission
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Calculate transfer speed and time remaining
  useEffect(() => {
    if (transferState === 'transferring' && selectedFiles) {
      const totalSize = selectedFiles.reduce((acc, f) => acc + f.size, 0);
      const transferredSize = (totalSize * progress) / 100;
      setTransferSpeed(transferredSize / 1000000); // MB/s approximation
      const remainingSize = totalSize - transferredSize;
      const speed = transferSpeed || 1;
      setTimeRemaining(remainingSize / (speed * 1000000)); // seconds
      
      // Save progress to localStorage
      localStorage.setItem('portal_transfer_progress', progress.toString());
    } else {
      setTransferSpeed(0);
      setTimeRemaining(0);
      if (transferState === 'completed') {
        localStorage.removeItem('portal_transfer_progress');
      }
    }
  }, [progress, transferState, selectedFiles]);

  // Restore progress from localStorage on mount
  useEffect(() => {
    const savedProgress = localStorage.getItem('portal_transfer_progress');
    if (savedProgress) {
      // Could restore progress state here if needed
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#1a1c1a] text-[#e8e4d9] font-pixel p-4 md:p-8 flex flex-col gap-4 relative overflow-hidden selection:bg-[#e8e4d9] selection:text-[#1a1c1a]">
      <div className="absolute inset-0 z-0 bg-noise pointer-events-none"></div>

      {/* Top Marquee */}
      <div className="relative z-10 border border-[#e8e4d9] rounded-full py-2 px-4 flex items-center overflow-hidden text-xl md:text-2xl uppercase whitespace-nowrap">
         <div className="animate-marquee flex gap-8 items-center">
            <span>SYSTEM 001</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>BOOT SEQUENCE INITIATED</span>
            <span>ファイル転送</span>
            <span>E2E ENCRYPTION</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>SYSTEM 001</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>BOOT SEQUENCE INITIATED</span>
            <span>ファイル転送</span>
            <span>E2E ENCRYPTION</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>SYSTEM 001</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>BOOT SEQUENCE INITIATED</span>
            <span>ファイル転送</span>
            <span>E2E ENCRYPTION</span>
            <div className="w-8 h-4 pixel-checker"></div>
         </div>
      </div>

      {/* Giant Title */}
      <div className="relative z-10 w-full flex justify-center items-center py-4 md:py-8">
        <h1 className="font-display font-bold text-[15vw] leading-[0.8] tracking-tighter text-[#e8e4d9]">
          PORTAL
        </h1>
      </div>

      {/* Middle Marquee */}
      <div className="relative z-10 border border-[#e8e4d9] rounded-full py-2 px-4 flex items-center overflow-hidden text-xl md:text-2xl uppercase whitespace-nowrap">
         <div className="animate-marquee flex gap-8 items-center" style={{ animationDirection: 'reverse' }}>
            <span>CAPACITY: UNLIMITED</span>
            <span>ポータル</span>
            <span>PORTAL ENTRANCE</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>NO SERVERS</span>
            <span>ゼロトレース</span>
            <span>CAPACITY: UNLIMITED</span>
            <span>ポータル</span>
            <span>PORTAL ENTRANCE</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>NO SERVERS</span>
            <span>ゼロトレース</span>
            <span>CAPACITY: UNLIMITED</span>
            <span>ポータル</span>
            <span>PORTAL ENTRANCE</span>
            <div className="w-8 h-4 pixel-checker"></div>
            <span>NO SERVERS</span>
            <span>ゼロトレース</span>
         </div>
      </div>

      {/* Main Grid */}
      <div className="relative z-10 flex-1 border border-[#e8e4d9] rounded-3xl overflow-hidden flex flex-col lg:flex-row glow-subtle">
        
        {/* Left: Transfer UI */}
        <div className="flex-1 border-b lg:border-b-0 lg:border-r border-[#e8e4d9] p-6 md:p-8 flex flex-col gap-6">
          {isInitiator ? (
            <>
              {!selectedFiles || selectedFiles.length === 0 ? (
                <div 
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  className="flex-1 border border-[#e8e4d9] border-dashed p-8 md:p-12 flex flex-col items-center justify-center text-center hover:bg-[#e8e4d9] hover:text-[#1a1c1a] transition-colors cursor-pointer group min-h-[300px]"
                >
                  <div className="text-4xl mb-4 group-hover:animate-bounce">↓</div>
                  <p className="text-2xl uppercase mb-2">Initialize Upload</p>
                  <p className="text-xl mb-4 opacity-80">Drag & drop or click</p>
                  <div className="flex gap-4">
                    <label className="text-xl border border-current px-6 py-2 cursor-pointer uppercase">
                      Select Files
                      <input type="file" className="hidden" onChange={handleFileChange} multiple />
                    </label>
                    <label className="text-xl border border-current px-6 py-2 cursor-pointer uppercase">
                      Select Folder
                      <input type="file" className="hidden" onChange={handleFileChange} webkitdirectory />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="border border-[#e8e4d9] p-4 flex flex-col gap-3 max-h-[300px] overflow-y-auto scrollbar-thin">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xl uppercase">Selected Files ({selectedFiles.length})</p>
                    <button onClick={() => setSelectedFiles(null)} className="text-xl border border-[#e8e4d9] px-4 py-1 hover:bg-[#e8e4d9] hover:text-[#1a1c1a] uppercase transition-colors whitespace-nowrap">
                      Clear All
                    </button>
                  </div>
                  {selectedFiles.map((file, index) => (
                    <div key={index} className="flex items-center gap-3 p-2 border border-[#e8e4d9] hover:bg-[#e8e4d9]/10">
                      {file.type.startsWith('image/') ? (
                        <img src={URL.createObjectURL(file)} alt={file.name} className="w-12 h-12 object-cover border border-[#e8e4d9]" />
                      ) : (
                        <div className="w-12 h-12 border border-[#e8e4d9] flex items-center justify-center text-xs uppercase">
                          {file.name.split('.').pop()}
                        </div>
                      )}
                      <div className="flex-1 overflow-hidden">
                        <p className="text-lg truncate">{file.name}</p>
                        <p className="text-sm opacity-80">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                        {transferState === 'transferring' && (
                          <div className="h-1 w-full border border-[#e8e4d9] p-0.5 mt-1">
                            <div 
                              className="h-full bg-[#e8e4d9] transition-all duration-300" 
                              style={{ width: `${fileProgress[file.name] || progress}%` }}
                            ></div>
                          </div>
                        )}
                      </div>
                      <button onClick={() => {
                        const newFiles = selectedFiles.filter((_, i) => i !== index);
                        setSelectedFiles(newFiles.length > 0 ? newFiles : null);
                      }} className="text-lg border border-[#e8e4d9] px-2 py-1 hover:bg-[#e8e4d9] hover:text-[#1a1c1a] transition-colors">
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-4">
                <div className="border border-[#e8e4d9] p-4">
                  <p className="text-xl uppercase mb-2">Secure Link</p>
                  <div className="flex items-center gap-2 mb-3">
                    <input 
                      type="text" 
                      readOnly 
                      value={shareLink} 
                      className="flex-1 bg-transparent border border-[#e8e4d9] text-lg md:text-xl p-2 outline-none font-mono"
                    />
                    <button 
                      onClick={copyLink}
                      className="border border-[#e8e4d9] px-4 py-2 hover:bg-[#e8e4d9] hover:text-[#1a1c1a] transition-colors text-lg md:text-xl uppercase whitespace-nowrap"
                    >
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <button 
                    onClick={() => setShowQR(!showQR)}
                    className="w-full border border-[#e8e4d9] py-2 hover:bg-[#e8e4d9] hover:text-[#1a1c1a] transition-colors text-lg uppercase"
                  >
                    {showQR ? 'Hide QR Code' : 'Show QR Code'}
                  </button>
                  {showQR && (
                    <div className="mt-4 flex justify-center">
                      <div className="border-4 border-[#e8e4d9] p-4 bg-[#1a1c1a] relative">
                        <div className="absolute -top-1 -left-1 w-4 h-4 border-t-4 border-l-4 border-[#0f0]"></div>
                        <div className="absolute -top-1 -right-1 w-4 h-4 border-t-4 border-r-4 border-[#0f0]"></div>
                        <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-4 border-l-4 border-[#0f0]"></div>
                        <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-4 border-r-4 border-[#0f0]"></div>
                        <QRCodeSVG 
                          value={shareLink} 
                          size={200} 
                          bgColor="#1a1c1a" 
                          fgColor="#e8e4d9"
                          level="M"
                          includeMargin={false}
                        />
                        <div className="text-center mt-2 text-sm uppercase tracking-widest opacity-70">Scan to Connect</div>
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="flex items-center justify-between border border-[#e8e4d9] p-4 text-xl uppercase">
                  <span>Uplink Status:</span>
                  <span className={connectionState === 'connected' ? 'text-[#e8e4d9]' : 'opacity-70'}>{connectionState === 'connected' ? 'Connected' : 'Awaiting Peer'}</span>
                </div>
              </div>

              {transferState !== 'idle' && (
                <div className="border border-[#e8e4d9] p-4">
                  <div className="flex justify-between text-xl uppercase mb-2">
                    <span>Transmitting</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-4 w-full border border-[#e8e4d9] p-0.5 mb-3">
                    <div className="h-full bg-[#e8e4d9] transition-all duration-300" style={{ width: `${progress}%` }}></div>
                  </div>
                  <div className="flex justify-between text-sm uppercase opacity-80">
                    <span>Speed: {transferSpeed.toFixed(2)} MB/s</span>
                    <span>ETA: {timeRemaining > 0 ? `${Math.ceil(timeRemaining)}s` : '--'}</span>
                  </div>
                </div>
              )}

              <button 
                onClick={handleStartTransfer}
                disabled={!selectedFiles || selectedFiles.length === 0 || connectionState !== 'connected' || transferState === 'transferring'}
                className="w-full bg-[#e8e4d9] text-[#1a1c1a] text-2xl uppercase py-4 border border-[#e8e4d9] hover:bg-transparent hover:text-[#e8e4d9] transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-bold"
              >
                {transferState === 'completed' ? 'Transmission Complete' : `Execute Transfer (${selectedFiles?.length || 0} files)`}
              </button>
            </>
          ) : (
            <>
              <div className="text-center border border-[#e8e4d9] p-8 md:p-12">
                <div className="text-4xl mb-4">↓</div>
                <h2 className="text-3xl uppercase mb-2">Incoming Data</h2>
                <p className="text-xl uppercase opacity-80">Secure P2P Session Established</p>
              </div>

              <div className="flex items-center justify-between border border-[#e8e4d9] p-4 text-xl uppercase">
                <span>Connection</span>
                <span className={connectionState === 'connected' ? 'text-[#e8e4d9]' : 'opacity-70'}>{connectionState === 'connected' ? 'Active' : 'Connecting...'}</span>
              </div>

              {transferState === 'transferring' && (
                <div className="border border-[#e8e4d9] p-4">
                  <div className="flex justify-between text-xl uppercase mb-2">
                    <span>Receiving</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-4 w-full border border-[#e8e4d9] p-0.5 mb-3">
                    <div className="h-full bg-[#e8e4d9] transition-all duration-300" style={{ width: `${progress}%` }}></div>
                  </div>
                  <div className="flex justify-between text-sm uppercase opacity-80">
                    <span>Speed: {transferSpeed.toFixed(2)} MB/s</span>
                    <span>ETA: {timeRemaining > 0 ? `${Math.ceil(timeRemaining)}s` : '--'}</span>
                  </div>
                </div>
              )}

              {transferState === 'completed' && receivedFile && (
                <div className="flex flex-col gap-4">
                  <div className="border border-[#e8e4d9] p-4 flex items-center gap-3">
                    {receivedFile.metadata.type?.startsWith('image/') ? (
                      <img src={URL.createObjectURL(receivedFile.blob)} alt={receivedFile.metadata.name} className="w-16 h-16 object-cover border border-[#e8e4d9]" />
                    ) : (
                      <div className="w-16 h-16 border border-[#e8e4d9] flex items-center justify-center text-xs uppercase">
                        {receivedFile.metadata.name.split('.').pop()}
                      </div>
                    )}
                    <div className="flex-1 overflow-hidden">
                      <p className="text-2xl truncate">{receivedFile.metadata.name}</p>
                      <p className="text-xl opacity-80">{(receivedFile.metadata.size / (1024 * 1024)).toFixed(2)} MB</p>
                    </div>
                  </div>
                  <p className="text-center text-lg uppercase opacity-80">File downloaded automatically</p>
                </div>
              )}

              {transferState === 'idle' && connectionState === 'connected' && (
                <div className="text-center p-8 md:p-12 border border-[#e8e4d9] border-dashed min-h-[200px] flex items-center justify-center">
                  <p className="text-xl uppercase animate-pulse">Awaiting sender transmission...</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Middle: Logs */}
        <div className="flex-1 border-b lg:border-b-0 lg:border-r border-[#e8e4d9] flex flex-col">
           <div className="border-b border-[#e8e4d9] p-4 flex justify-between items-center text-2xl uppercase">
             <span>SYSTEM LOG</span>
             <div className="w-6 h-6 pixel-checker"></div>
           </div>
           <div className="p-4 flex-1 overflow-y-auto text-xl leading-relaxed space-y-1 h-64 lg:h-auto scrollbar-thin">
             {logs.map((log, i) => (
               <div key={i} className="opacity-90 hover:opacity-100 transition-opacity">{log}</div>
             ))}
             <div ref={logsEndRef} />
           </div>
        </div>

        {/* Right: Decorative / Status */}
        <div className="w-full lg:w-72 flex flex-col">
           <div className="border-b border-[#e8e4d9] p-4 text-center text-2xl font-mono">
             {time || '00:00:00'}
           </div>
           <div className="flex-1 p-6 flex flex-col items-center justify-center border-b border-[#e8e4d9] relative">
              <svg viewBox="0 0 100 100" className="w-full h-auto stroke-[#e8e4d9] fill-none" strokeWidth="1">
                 <path d="M50 10 L10 90 L90 90 Z" />
                 <path d="M50 20 L20 90 L80 90 Z" />
                 <path d="M50 30 L30 90 L70 90 Z" />
                 <path d="M50 40 L40 90 L60 90 Z" />
                 <path d="M50 50 L50 90 L50 90 Z" />
              </svg>
              {transferState !== 'idle' && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-3xl font-bold">{progress}%</div>
                </div>
              )}
           </div>
           <div className="p-4 text-center text-2xl uppercase">
             <button 
               onClick={handleStartTransfer}
               disabled={!selectedFiles || selectedFiles.length === 0 || connectionState !== 'connected' || transferState === 'transferring'}
               className="w-full border border-[#e8e4d9] py-2 hover:bg-[#e8e4d9] hover:text-[#1a1c1a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-bold"
             >
               INITIATE SEQUENCE
             </button>
             <div className="mt-2 text-xl tracking-widest font-mono">{">>>>>>>>>>>"}</div>
           </div>
        </div>

      </div>
    </div>
  );
}
