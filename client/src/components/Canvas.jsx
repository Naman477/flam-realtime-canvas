import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';

const Canvas = forwardRef(({
  socket,
  roomId,
  currentUser,
  users = [],
  activeTool,
  activeColor,
  brushSize
}, ref) => {
  const canvasRef = useRef(null);
  const cacheCanvasRef = useRef(null);

  // Drawing state references to prevent re-renders on pointer movements
  const isDrawingRef = useRef(false);
  const currentStrokeIdRef = useRef(null);
  
  // Completed strokes (the history)
  const completedStrokesRef = useRef([]);
  // Remote active strokes in-progress (userId -> stroke object)
  const remoteActiveStrokesRef = useRef(new Map());
  // Remote cursors state (userId -> { name, color, lastSeen, x, y, trail: [{x, y}] })
  const remoteCursorsRef = useRef(new Map());

  // Cursor throttling emitter variables
  const lastEmitTimeRef = useRef(0);
  const currentCursorPosRef = useRef({ x: 0, y: 0 });

  // Expose functions to the parent App component (Undo / Redo / Clear / Export)
  useImperativeHandle(ref, () => ({
    loadHistory(strokes) {
      completedStrokesRef.current = strokes || [];
      redrawCache();
    },
    undo() {
      console.log('Client emitting: stroke-undo, socket connected:', !!socket);
      if (socket) {
        socket.emit('stroke-undo');
      }
    },
    redo() {
      console.log('Client emitting: stroke-redo, socket connected:', !!socket);
      if (socket) {
        socket.emit('stroke-redo');
      }
    },
    clear() {
      console.log('Client emitting: canvas-clear, socket connected:', !!socket);
      if (socket) {
        socket.emit('canvas-clear');
      }
    },
    exportPNG() {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Create a temporary canvas to export.
      // We want to bake the warm paper surface background #FAF7F0 into the image
      // because otherwise transparency would look dark or default on some systems.
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const exportCtx = exportCanvas.getContext('2d');

      // Draw background
      exportCtx.fillStyle = '#FAF7F0';
      exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

      // Draw the cached completed strokes
      exportCtx.drawImage(cacheCanvasRef.current, 0, 0);

      // Save file
      const dataUrl = exportCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `flam-drafting-room-${roomId}.png`;
      link.href = dataUrl;
      link.click();
    }
  }), [socket, roomId]);

  // Create the offscreen cache canvas on mount
  useEffect(() => {
    cacheCanvasRef.current = document.createElement('canvas');
  }, []);

  // Socket sync listeners
  useEffect(() => {
    if (!socket) return;

    // Listen for remote draw start
    socket.on('stroke-start', (remoteStroke) => {
      remoteActiveStrokesRef.current.set(remoteStroke.id, remoteStroke);
    });

    // Listen for remote draw point addition
    socket.on('stroke-point', ({ strokeId, point }) => {
      const stroke = remoteActiveStrokesRef.current.get(strokeId);
      if (stroke) {
        stroke.points.push(point);
      }
    });

    // Listen for remote draw end (bake to cache)
    socket.on('stroke-end', ({ strokeId }) => {
      const stroke = remoteActiveStrokesRef.current.get(strokeId);
      if (stroke) {
        completedStrokesRef.current.push(stroke);
        drawStrokeToCanvas(cacheCanvasRef.current.getContext('2d'), stroke);
        remoteActiveStrokesRef.current.delete(strokeId);
      }
    });

    // Listen for remote undo
    socket.on('stroke-undo', ({ strokeId }) => {
      console.log('Client received stroke-undo event for ID:', strokeId);
      completedStrokesRef.current = completedStrokesRef.current.filter(
        s => s.id !== strokeId
      );
      redrawCache();
    });

    // Listen for remote redo
    socket.on('stroke-redo', (restoredStroke) => {
      console.log('Client received stroke-redo event for stroke:', restoredStroke.id);
      completedStrokesRef.current.push(restoredStroke);
      // Clean redraw of cache canvas to keep layering correct
      redrawCache();
    });

    // Listen for canvas clear
    socket.on('canvas-clear', () => {
      console.log('Client received canvas-clear event');
      completedStrokesRef.current = [];
      remoteActiveStrokesRef.current.clear();
      redrawCache();
    });

    // Listen for remote cursor movements
    socket.on('cursor-move', ({ userId, x, y }) => {
      const roomUsers = socket.listeners('user-joined'); // hook into user contexts
      const cursors = remoteCursorsRef.current;
      
      let cursorData = cursors.get(userId);
      if (!cursorData) {
        // Find user details from socket connection registry or fallback to random color
        cursorData = {
          trail: [],
          x: 0,
          y: 0
        };
      }

      // Add to trailing history (max 6 points)
      const prevPos = { x: cursorData.x, y: cursorData.y };
      let newTrail = [...cursorData.trail];
      if (prevPos.x !== 0 || prevPos.y !== 0) {
        newTrail.push(prevPos);
      }
      if (newTrail.length > 6) {
        newTrail.shift();
      }

      // Fetch name and color from user profile (available via server records)
      // Since it's stored dynamically, we will fetch from socket room status
      cursors.set(userId, {
        ...cursorData,
        x,
        y,
        trail: newTrail,
        lastSeen: Date.now()
      });
    });

    // Clean up cursors of users who disconnected
    socket.on('user-left', ({ userId }) => {
      remoteCursorsRef.current.delete(userId);
    });

    return () => {
      socket.off('stroke-start');
      socket.off('stroke-point');
      socket.off('stroke-end');
      socket.off('stroke-undo');
      socket.off('stroke-redo');
      socket.off('canvas-clear');
      socket.off('cursor-move');
      socket.off('user-left');
    };
  }, [socket]);

  // Main high-DPI scaling & resize logic
  const handleResize = () => {
    const canvas = canvasRef.current;
    const cache = cacheCanvasRef.current;
    if (!canvas || !cache) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // Set logical coordinate grid crisp sizes
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    cache.width = rect.width * dpr;
    cache.height = rect.height * dpr;

    // Apply scaling to both drawing contexts
    canvas.getContext('2d').scale(dpr, dpr);
    cache.getContext('2d').scale(dpr, dpr);

    // Redraw all completed drawings from memory to cache canvas
    redrawCache();
  };

  useEffect(() => {
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Redraw cache offscreen canvas from scratch
  const redrawCache = () => {
    const cache = cacheCanvasRef.current;
    if (!cache) return;

    const ctx = cache.getContext('2d');
    // Clear cache using transparent background, since base screen fills warm color
    ctx.clearRect(0, 0, cache.width, cache.height);

    completedStrokesRef.current.forEach((stroke) => {
      drawStrokeToCanvas(ctx, stroke);
    });
  };

  // Quadratic Curve Interpolated Line Drawing Function
  const drawStrokeToCanvas = (ctx, stroke) => {
    const points = stroke.points;
    if (!points || points.length === 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      // Clear strokes using the warm paper surface color
      ctx.strokeStyle = '#FAF7F0';
    } else {
      ctx.strokeStyle = stroke.color;
    }
    ctx.lineWidth = stroke.width;

    if (points.length === 1) {
      ctx.arc(points[0].x, points[0].y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    } else if (points.length === 2) {
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
      ctx.stroke();
    } else {
      ctx.moveTo(points[0].x, points[0].y);
      
      let i;
      for (i = 1; i < points.length - 2; i++) {
        const xc = (points[i].x + points[i + 1].x) / 2;
        const yc = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
      }
      
      // Interpolate last two coordinates
      ctx.quadraticCurveTo(
        points[i].x,
        points[i].y,
        points[i + 1].x,
        points[i + 1].y
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  // Main 60FPS requestAnimationFrame render loop
  useEffect(() => {
    let animationFrameId;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d');
      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);

      // 1. Clear onscreen canvas
      ctx.clearRect(0, 0, width, height);

      // 2. Draw offscreen cache layer (all completed drawing paths)
      if (cacheCanvasRef.current) {
        ctx.drawImage(cacheCanvasRef.current, 0, 0, width, height);
      }

      // 3. Draw active remote strokes in-progress
      remoteActiveStrokesRef.current.forEach((stroke) => {
        drawStrokeToCanvas(ctx, stroke);
      });

      // 4. Clean stale remote cursors (inactive for 5s) and draw active ones
      const now = Date.now();
      remoteCursorsRef.current.forEach((cursor, userId) => {
        if (now - cursor.lastSeen > 5000) {
          remoteCursorsRef.current.delete(userId);
          return;
        }

        // Fetch user info from the parent connection context
        const remoteUser = users.find(u => u.id === userId);
        const userColor = remoteUser?.color || '#4DA8FF';
        const nameText = remoteUser?.name || 'Collaborator';

        // Draw cursor trail (decreasing opacity dots with user's specific color)
        cursor.trail.forEach((point, index) => {
          const alpha = (index + 1) / (cursor.trail.length + 1) * 0.4;
          ctx.beginPath();
          ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
          // Convert alpha transparency to hex format for user color trail
          const hexAlpha = Math.floor(alpha * 255).toString(16).padStart(2, '0');
          ctx.fillStyle = `${userColor}${hexAlpha}`;
          ctx.fill();
        });

        // Draw cursor indicator circle (outer halo + inner solid dot)
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = `${userColor}33`; // 20% opacity halo
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = userColor; // solid cursor core
        ctx.fill();

        // Draw text label badge
        ctx.font = "bold 9px 'Space Grotesk', sans-serif";
        const textWidth = ctx.measureText(nameText).width;
        const paddingX = 6;
        const paddingY = 4;
        const rectWidth = textWidth + paddingX * 2;
        const rectHeight = 14 + paddingY;
        const rectX = cursor.x + 8;
        const rectY = cursor.y - 6;

        // Badge container
        ctx.beginPath();
        ctx.roundRect(rectX, rectY, rectWidth, rectHeight, 4);
        ctx.fillStyle = '#1D2027'; // Dark background
        ctx.strokeStyle = '#2A2E38'; // Hairline border
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();

        // Badge username text
        ctx.fillStyle = '#EDEDF0';
        ctx.fillText(nameText, rectX + paddingX, rectY + 12);
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [socket]);

  // Handle local drawing pointer actions
  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handlePointerDown = (e) => {
    if (!currentUser || !socket) return;
    
    // We only support primary mouse/stylus click (left click)
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    canvasRef.current.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const coords = getCoordinates(e);

    const strokeId = `${currentUser.id}-${Date.now()}`;
    currentStrokeIdRef.current = strokeId;

    const newStroke = {
      id: strokeId,
      userId: currentUser.id,
      tool: activeTool,
      color: activeColor,
      width: brushSize,
      points: [coords],
      isDeleted: false
    };

    // Store in remote ref mimicking local active rendering
    remoteActiveStrokesRef.current.set(strokeId, newStroke);

    // Emit stroke-start socket message
    socket.emit('stroke-start', newStroke);
  };

  const handlePointerMove = (e) => {
    const coords = getCoordinates(e);
    currentCursorPosRef.current = coords;

    // Throttled cursor emission to server (every 30ms)
    const now = Date.now();
    if (now - lastEmitTimeRef.current > 30 && socket && currentUser) {
      socket.emit('cursor-move', coords);
      lastEmitTimeRef.current = now;
    }

    if (!isDrawingRef.current) return;

    const strokeId = currentStrokeIdRef.current;
    const stroke = remoteActiveStrokesRef.current.get(strokeId);
    
    if (stroke) {
      stroke.points.push(coords);
      // Emit point addition socket event
      socket.emit('stroke-point', { strokeId, point: coords });
    }
  };

  const handlePointerUp = (e) => {
    if (!isDrawingRef.current) return;
    
    canvasRef.current.releasePointerCapture(e.pointerId);
    isDrawingRef.current = false;

    const strokeId = currentStrokeIdRef.current;
    const stroke = remoteActiveStrokesRef.current.get(strokeId);

    if (stroke && socket) {
      socket.emit('stroke-end', { strokeId });
      
      // Bake finished stroke into the local cache canvas immediately
      completedStrokesRef.current.push(stroke);
      drawStrokeToCanvas(cacheCanvasRef.current.getContext('2d'), stroke);
      
      // Remove from active rendering map
      remoteActiveStrokesRef.current.delete(strokeId);
    }
    
    currentStrokeIdRef.current = null;
  };

  // Render client canvas with custom styling properties
  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={styles.canvas}
      aria-label="Interactive collaborative drawing canvas. Use mouse or touch to draw."
    />
  );
});

Canvas.displayName = 'Canvas';

const styles = {
  canvas: {
    display: 'block',
    width: '100vw',
    height: '100vh',
    backgroundColor: '#FAF7F0', // warm off-white drafting paper
    cursor: 'crosshair',
    touchAction: 'none', // prevent default scrolling gestures on touch screens
  }
};

export default Canvas;
