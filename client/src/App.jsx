import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { Copy, Check, Palette, LogIn } from 'lucide-react';
import Canvas from './components/Canvas';
import Toolbar from './components/Toolbar';
import PresenceRail from './components/PresenceRail';

const SOCKET_URL = import.meta.env.DEV ? 'http://localhost:3001' : window.location.origin;

function generateRoomCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function App() {
  const [roomId, setRoomId] = useState('');
  const [username, setUsername] = useState(() => localStorage.getItem('flam_username') || '');
  const [isJoined, setIsJoined] = useState(false);
  const [socket, setSocket] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [copied, setCopied] = useState(false);

  // Drawing state shared with Canvas and Toolbar
  const [activeTool, setActiveTool] = useState('pen'); // 'pen' or 'eraser'
  const [activeColor, setActiveColor] = useState('#FF6B57'); // default: coral
  const [brushSize, setBrushSize] = useState(5);
  
  // Custom event handlers for Undo/Redo/Clear to pass to Canvas
  const canvasRef = useRef(null);

  // Handle Room ID query param on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let room = params.get('room');
    if (!room) {
      room = generateRoomCode();
      const newUrl = `${window.location.origin}${window.location.pathname}?room=${room}`;
      window.history.replaceState(null, '', newUrl);
    }
    setRoomId(room);
  }, []);

  // Handle Socket connection once username and room are confirmed
  useEffect(() => {
    if (!roomId || !username || !isJoined) return;

    const newSocket = io(SOCKET_URL, {
      transports: ['websocket']
    });

    setSocket(newSocket);

    newSocket.emit('join-room', { roomId, name: username });

    newSocket.on('init-room', ({ user, users, strokes }) => {
      setCurrentUser(user);
      setUsers(users);
      // Pass the historical strokes to the canvas once loaded
      if (canvasRef.current) {
        canvasRef.current.loadHistory(strokes);
      }
    });

    newSocket.on('user-joined', (newUser) => {
      setUsers((prev) => {
        // Prevent duplicate logs
        if (prev.some(u => u.id === newUser.id)) return prev;
        return [...prev, newUser];
      });
    });

    newSocket.on('user-left', ({ userId }) => {
      setUsers((prev) => prev.filter(u => u.id !== userId));
    });

    return () => {
      newSocket.disconnect();
    };
  }, [roomId, username, isJoined]);

  // Copy shareable link to clipboard
  const handleCopyLink = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed) {
      localStorage.setItem('flam_username', trimmed);
      setUsername(trimmed);
      setIsJoined(true);
    }
  };

  // Render Login Modal if not joined yet
  if (!isJoined) {
    return (
      <div style={styles.modalOverlay}>
        <form onSubmit={handleJoin} style={styles.modalCard}>
          <div style={styles.modalHeader}>
            <Palette size={32} color="#FF6B57" />
            <h1 style={styles.modalTitle}>Flam Canvas</h1>
          </div>
          <p style={styles.modalSubtitle}>Join a collaborative, real-time spatial drawing board.</p>
          
          <div style={styles.inputGroup}>
            <label htmlFor="username-input" style={styles.inputLabel}>Drafting Board Nickname</label>
            <input
              id="username-input"
              type="text"
              placeholder="e.g., Architect, Designer, Guest"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={styles.modalInput}
              autoFocus
              maxLength={20}
              required
            />
          </div>

          <button type="submit" style={styles.modalButton}>
            <span>Enter Drafting Room</span>
            <LogIn size={18} />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Top Left: Room Code Badge */}
      <div style={styles.roomBadge}>
        <span style={styles.roomLabel}>ROOM</span>
        <span style={styles.roomCode}>{roomId}</span>
        <button
          onClick={handleCopyLink}
          style={styles.copyButton}
          aria-label="Copy invitation link"
        >
          {copied ? <Check size={14} color="#2DD4BF" /> : <Copy size={14} />}
          <span style={styles.copyText}>{copied ? 'Copied' : 'Copy Link'}</span>
        </button>
      </div>

      {/* Top Right: Connected Users */}
      <PresenceRail users={users} currentUser={currentUser} />

      {/* Fullscreen Interactive Canvas */}
      <Canvas
        ref={canvasRef}
        socket={socket}
        roomId={roomId}
        currentUser={currentUser}
        users={users}
        activeTool={activeTool}
        activeColor={activeColor}
        brushSize={brushSize}
      />

      {/* Bottom Center: Floating Action Toolbar */}
      <Toolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        activeColor={activeColor}
        setActiveColor={setActiveColor}
        brushSize={brushSize}
        setBrushSize={setBrushSize}
        onUndo={() => canvasRef.current?.undo()}
        onRedo={() => canvasRef.current?.redo()}
        onClear={() => canvasRef.current?.clear()}
        onExport={() => canvasRef.current?.exportPNG()}
      />
    </div>
  );
}

const styles = {
  container: {
    position: 'relative',
    width: '100vw',
    height: '100vh',
    backgroundColor: '#14161B',
    overflow: 'hidden',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#14161B',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  modalCard: {
    backgroundColor: '#1D2027',
    border: '1px solid #2A2E38',
    borderRadius: '16px',
    padding: '32px',
    width: '100%',
    maxWidth: '420px',
    textAlign: 'center',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.4)',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    marginBottom: '16px',
  },
  modalTitle: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '28px',
    fontWeight: 'bold',
    color: '#EDEDF0',
    letterSpacing: '-0.5px',
  },
  modalSubtitle: {
    fontFamily: "'Inter', sans-serif",
    fontSize: '14px',
    color: '#8B8F9C',
    lineHeight: '1.5',
    marginBottom: '24px',
  },
  inputGroup: {
    textAlign: 'left',
    marginBottom: '24px',
  },
  inputLabel: {
    display: 'block',
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '12px',
    fontWeight: '500',
    color: '#8B8F9C',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    marginBottom: '8px',
  },
  modalInput: {
    width: '100%',
    backgroundColor: '#14161B',
    border: '1px solid #2A2E38',
    borderRadius: '8px',
    padding: '12px 16px',
    color: '#EDEDF0',
    fontFamily: "'Inter', sans-serif",
    fontSize: '15px',
    transition: 'border-color 0.2s',
  },
  modalButton: {
    width: '100%',
    backgroundColor: '#FF6B57', // Flame Coral accent
    border: 'none',
    borderRadius: '8px',
    padding: '14px',
    color: '#14161B',
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'background-color 0.2s, transform 0.1s',
  },
  roomBadge: {
    position: 'absolute',
    top: '20px',
    left: '20px',
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#1D2027',
    border: '1px solid #2A2E38',
    borderRadius: '8px',
    padding: '6px 12px',
    zIndex: 100,
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)',
  },
  roomLabel: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#8B8F9C',
    marginRight: '8px',
    letterSpacing: '0.5px',
  },
  roomCode: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: '14px',
    fontWeight: '500',
    color: '#EDEDF0',
    marginRight: '12px',
  },
  copyButton: {
    backgroundColor: '#14161B',
    border: '1px solid #2A2E38',
    borderRadius: '4px',
    padding: '4px 8px',
    color: '#8B8F9C',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    transition: 'color 0.2s, background-color 0.2s',
  },
  copyText: {
    fontFamily: "'Inter', sans-serif",
    fontSize: '11px',
    fontWeight: '500',
  }
};
