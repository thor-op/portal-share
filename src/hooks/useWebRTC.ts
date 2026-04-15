import { useState, useEffect, useRef, useCallback } from 'react';
import { encryptChunk, decryptChunk } from '../lib/crypto';

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';
type TransferState = 'idle' | 'transferring' | 'completed' | 'error';

interface FileMetadata {
  name: string;
  size: number;
  type: string;
}

export function useWebRTC(roomId: string | null, encryptionKey: CryptoKey | null, isInitiator: boolean) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [transferState, setTransferState] = useState<TransferState>('idle');
  const [progress, setProgress] = useState(0);
  const [receivedFile, setReceivedFile] = useState<{ blob: Blob; metadata: FileMetadata } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);

  const fileMetadataRef = useRef<FileMetadata | null>(null);
  const receivedChunksRef = useRef<ArrayBuffer[]>([]);
  const receivedSizeRef = useRef(0);

  const CHUNK_SIZE = 64 * 1024; // 64KB

  const addLog = useCallback((msg: string) => {
    const time = new Date().toISOString().split('T')[1].substring(0, 8);
    setLogs(prev => [...prev, `[${time}] ${msg}`]);
  }, []);

  useEffect(() => {
    if (!roomId || !encryptionKey) return;

    addLog(`INITIALIZING SECURE PROTOCOL...`);
    addLog(`ROOM ID: ${roomId.substring(0, 8)}...`);

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/signaling`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      addLog(`SIGNALING SERVER CONNECTED`);
      ws.send(JSON.stringify({ type: 'join', room: roomId }));
      setConnectionState('connecting');
    };

    ws.onmessage = async (event) => {
      const message = JSON.parse(event.data);

      if (message.type === 'peer-joined' && isInitiator) {
        addLog(`PEER DETECTED. INITIATING HANDSHAKE...`);
        const pc = createPeerConnection();
        const dc = pc.createDataChannel('fileTransfer');
        setupDataChannel(dc);
        dcRef.current = dc;

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: 'offer', payload: offer }));
        addLog(`OFFER SENT`);
      } else if (message.type === 'offer' && !isInitiator) {
        addLog(`OFFER RECEIVED. GENERATING ANSWER...`);
        const pc = createPeerConnection();
        pc.ondatachannel = (e) => {
          setupDataChannel(e.channel);
          dcRef.current = e.channel;
        };
        await pc.setRemoteDescription(new RTCSessionDescription(message.payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        ws.send(JSON.stringify({ type: 'answer', payload: answer }));
        addLog(`ANSWER SENT`);
      } else if (message.type === 'answer' && isInitiator) {
        addLog(`ANSWER RECEIVED. ESTABLISHING P2P...`);
        if (pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(message.payload));
        }
      } else if (message.type === 'candidate') {
        if (pcRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(message.payload));
        }
      } else if (message.type === 'peer-left') {
        addLog(`WARNING: PEER DISCONNECTED`);
        setConnectionState('disconnected');
        cleanup();
      }
    };

    ws.onerror = () => {
      addLog(`ERROR: SIGNALING SERVER FAILURE`);
      setConnectionState('error');
      setError('Signaling server error');
    };

    return () => {
      cleanup();
    };
  }, [roomId, encryptionKey, isInitiator, addLog]);

  const createPeerConnection = () => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
      ],
    });

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current) {
        wsRef.current.send(JSON.stringify({ type: 'candidate', payload: event.candidate }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        addLog(`P2P CONNECTION ESTABLISHED. ENCRYPTION ACTIVE.`);
        setConnectionState('connected');
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        addLog(`P2P CONNECTION LOST.`);
        setConnectionState('disconnected');
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const setupDataChannel = (dc: RTCDataChannel) => {
    dc.binaryType = 'arraybuffer';
    
    dc.onopen = () => {
      addLog(`DATA CHANNEL OPEN. READY FOR TRANSMISSION.`);
    };

    dc.onmessage = async (event) => {
      if (typeof event.data === 'string') {
        const msg = JSON.parse(event.data);
        if (msg.type === 'metadata') {
          addLog(`INCOMING FILE METADATA: ${msg.payload.name}`);
          fileMetadataRef.current = msg.payload;
          receivedChunksRef.current = [];
          receivedSizeRef.current = 0;
          setTransferState('transferring');
          setProgress(0);
        } else if (msg.type === 'eof') {
          addLog(`TRANSMISSION COMPLETE. DECRYPTING...`);
          if (fileMetadataRef.current) {
            const blob = new Blob(receivedChunksRef.current, { type: fileMetadataRef.current.type });
            setReceivedFile({ blob, metadata: fileMetadataRef.current });
            setTransferState('completed');
            setProgress(100);
            addLog(`FILE READY FOR DOWNLOAD.`);
          }
        }
      } else if (event.data instanceof ArrayBuffer) {
        if (!encryptionKey) return;
        try {
          const data = new Uint8Array(event.data);
          const iv = data.slice(0, 12);
          const ciphertext = data.slice(12);
          const decryptedChunk = await decryptChunk(encryptionKey, iv, ciphertext);
          
          receivedChunksRef.current.push(decryptedChunk);
          receivedSizeRef.current += decryptedChunk.byteLength;
          
          if (fileMetadataRef.current && fileMetadataRef.current.size > 0) {
            setProgress(Math.round((receivedSizeRef.current / fileMetadataRef.current.size) * 100));
          }
        } catch (err) {
          console.error('Decryption error:', err);
          addLog(`CRITICAL: DECRYPTION FAILED.`);
          setError('Failed to decrypt file chunk.');
          setTransferState('error');
        }
      }
    };

    dc.onerror = (err) => {
      console.error('Data channel error:', err);
      addLog(`ERROR: DATA CHANNEL FAILURE.`);
      setError('Data channel error');
      setTransferState('error');
    };
  };

  const sendFile = async (file: File) => {
    if (!dcRef.current || dcRef.current.readyState !== 'open' || !encryptionKey) {
      setError('Not connected or missing encryption key');
      return;
    }

    addLog(`INITIATING TRANSFER: ${file.name}`);
    setTransferState('transferring');
    setProgress(0);

    // Send metadata
    const metadata: FileMetadata = {
      name: file.name,
      size: file.size,
      type: file.type,
    };
    dcRef.current.send(JSON.stringify({ type: 'metadata', payload: metadata }));

    // Read and send chunks
    let offset = 0;
    const reader = new FileReader();

    const readNextChunk = () => {
      const slice = file.slice(offset, offset + CHUNK_SIZE);
      reader.readAsArrayBuffer(slice);
    };

    reader.onload = async (e) => {
      if (e.target?.result instanceof ArrayBuffer) {
        try {
          const { iv, ciphertext } = await encryptChunk(encryptionKey, e.target.result);
          
          const combined = new Uint8Array(iv.length + ciphertext.byteLength);
          combined.set(iv, 0);
          combined.set(new Uint8Array(ciphertext), iv.length);

          while (dcRef.current && dcRef.current.bufferedAmount > dcRef.current.bufferedAmountLowThreshold) {
            await new Promise(resolve => setTimeout(resolve, 10));
          }

          if (dcRef.current && dcRef.current.readyState === 'open') {
             dcRef.current.send(combined.buffer);
             offset += e.target.result.byteLength;
             setProgress(Math.round((offset / file.size) * 100));

             if (offset < file.size) {
               readNextChunk();
             } else {
               dcRef.current.send(JSON.stringify({ type: 'eof' }));
               setTransferState('completed');
               addLog(`TRANSFER COMPLETE.`);
             }
          }
        } catch (err) {
          console.error('Encryption/Sending error:', err);
          addLog(`CRITICAL: ENCRYPTION FAILED.`);
          setError('Failed to encrypt or send file.');
          setTransferState('error');
        }
      }
    };

    reader.onerror = () => {
      addLog(`ERROR: FILE READ FAILED.`);
      setError('Error reading file');
      setTransferState('error');
    };

    readNextChunk();
  };

  const cleanup = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (dcRef.current) {
      dcRef.current.close();
      dcRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  return {
    connectionState,
    transferState,
    progress,
    receivedFile,
    error,
    logs,
    sendFile,
  };
}
