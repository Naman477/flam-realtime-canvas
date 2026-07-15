const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Configure CORS for development
app.use(cors());

// Serve React build static files
app.use(express.static(path.join(__dirname, 'public')));

// Fallback all routes to index.html for React SPA router
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Presence palette
const COLORS = [
  '#FF6B57', // coral
  '#2DD4BF', // teal
  '#8B7CF6', // violet
  '#F5B841', // gold
  '#4DA8FF', // sky
  '#F472B6'  // rose
];

// In-memory room state: roomId -> { strokes: [], users: Map }
const rooms = new Map();

// Helper to clean up empty rooms
function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      strokes: [],
      users: new Map(),
      colorCounter: 0
    });
  }
  return rooms.get(roomId);
}

io.on('connection', (socket) => {
  let currentRoomId = null;
  let userId = socket.id;

  socket.on('join-room', ({ roomId, name }) => {
    currentRoomId = roomId;
    socket.join(roomId);

    const room = getOrCreateRoom(roomId);
    
    // Assign color round-robin style
    const color = COLORS[room.colorCounter % COLORS.length];
    room.colorCounter++;

    // Create user object
    const user = {
      id: userId,
      name: name || `Creative ${room.users.size + 1}`,
      color: color,
      cursor: null
    };

    room.users.set(userId, user);

    // Send initialization data back to the user
    // 1. Assigned user profile (id, name, color)
    // 2. All current users in the room (converted Map -> Array)
    // 3. Existing non-deleted strokes for late-joiner sync
    socket.emit('init-room', {
      user,
      users: Array.from(room.users.values()),
      strokes: room.strokes.filter(s => !s.isDeleted)
    });

    // Broadcast user joined to other clients
    socket.to(roomId).emit('user-joined', user);

    console.log(`User ${user.name} (${userId}) joined room ${roomId}`);
  });

  socket.on('stroke-start', (strokeData) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    // Clear any redo history for this user (standard graphics undo/redo behavior)
    room.strokes = room.strokes.filter(
      s => !(s.userId === userId && s.isDeleted)
    );

    const newStroke = {
      id: strokeData.id,
      userId: userId,
      tool: strokeData.tool,
      color: strokeData.color,
      width: strokeData.width,
      points: strokeData.points || [],
      isDeleted: false
    };

    room.strokes.push(newStroke);
    socket.to(currentRoomId).emit('stroke-start', newStroke);
  });

  socket.on('stroke-point', ({ strokeId, point }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const stroke = room.strokes.find(s => s.id === strokeId);
    if (stroke) {
      stroke.points.push(point);
      socket.to(currentRoomId).emit('stroke-point', { strokeId, point });
    }
  });

  socket.on('stroke-end', ({ strokeId }) => {
    if (!currentRoomId) return;
    socket.to(currentRoomId).emit('stroke-end', { strokeId });
  });

  socket.on('stroke-undo', () => {
    console.log(`Server received stroke-undo request from ${userId} in room ${currentRoomId}`);
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) {
      console.log(`Room ${currentRoomId} not found for undo`);
      return;
    }

    // Find last non-deleted stroke by this user
    const strokeIndex = [...room.strokes]
      .reverse()
      .findIndex(s => s.userId === userId && !s.isDeleted);

    console.log(`Found last active stroke index to undo: ${strokeIndex}`);

    if (strokeIndex !== -1) {
      // Because we reversed, convert back to normal index
      const actualIndex = room.strokes.length - 1 - strokeIndex;
      room.strokes[actualIndex].isDeleted = true;
      
      const strokeId = room.strokes[actualIndex].id;
      console.log(`Undoing stroke ID: ${strokeId}`);
      io.to(currentRoomId).emit('stroke-undo', { strokeId });
    } else {
      console.log(`No undoable stroke found for user ${userId}`);
    }
  });

  socket.on('stroke-redo', () => {
    console.log(`Server received stroke-redo request from ${userId} in room ${currentRoomId}`);
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) {
      console.log(`Room ${currentRoomId} not found for redo`);
      return;
    }

    // Find last deleted stroke by this user (to restore)
    const strokeIndex = [...room.strokes]
      .reverse()
      .findIndex(s => s.userId === userId && s.isDeleted);

    console.log(`Found last deleted stroke index to restore: ${strokeIndex}`);

    if (strokeIndex !== -1) {
      const actualIndex = room.strokes.length - 1 - strokeIndex;
      room.strokes[actualIndex].isDeleted = false;

      const stroke = room.strokes[actualIndex];
      console.log(`Restoring stroke ID: ${stroke.id}`);
      io.to(currentRoomId).emit('stroke-redo', stroke);
    } else {
      console.log(`No redoable stroke found for user ${userId}`);
    }
  });

  socket.on('canvas-clear', () => {
    console.log(`Server received canvas-clear request from ${userId} in room ${currentRoomId}`);
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) {
      console.log(`Room ${currentRoomId} not found for clear`);
      return;
    }

    room.strokes = [];
    console.log('Room strokes array cleared.');
    io.to(currentRoomId).emit('canvas-clear');
  });

  socket.on('cursor-move', ({ x, y }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const user = room.users.get(userId);
    if (user) {
      user.cursor = { x, y };
      socket.to(currentRoomId).emit('cursor-move', {
        userId: userId,
        x,
        y
      });
    }
  });

  socket.on('disconnect', () => {
    if (currentRoomId) {
      const room = rooms.get(currentRoomId);
      if (room) {
        room.users.delete(userId);
        socket.to(currentRoomId).emit('user-left', { userId });
        
        // Clean up empty room to avoid leaks
        if (room.users.size === 0) {
          rooms.delete(currentRoomId);
          console.log(`Room ${currentRoomId} cleared since it has no remaining users.`);
        }
      }
    }
    console.log(`User ${userId} disconnected`);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
