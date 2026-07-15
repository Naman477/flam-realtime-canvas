# Real-Time Collaborative Drafting Table

A production-quality, high-performance real-time collaborative drawing canvas built for a Frontend R&D hiring assignment. Multiple users can join a shared room and draw synchronously while seeing each other's strokes and live cursors with near-zero latency.

The project follows a **lit drafting table** concept: the chrome recedes, and the drawing surface is the hero.

## 📸 Demo & Interface Design

- **Canvas Background**: Warm drafting paper (`#FAF7F0`)
- **Dark Chrome / Sidebar UI**: Sleek near-black ink (`#14161B`)
- **Floating Toolbar**: Glassmorphic dark panel (`#1D2027`) centered at the bottom of the screen.
- **Curated Presence Palette**: Predefined non-generic visual colors (Coral, Teal, Violet, Gold, Sky, Rose) assigned round-robin.

---

## 🏗️ System Architecture

The application is architected as a single-process Node.js service to fit Render's free tier and avoid CORS issues.

```mermaid
flowchart TB
    subgraph Client [React + Vite App]
        UI[Toolbar, Room badge, PresenceRail]
        CanvasOn[Onscreen Canvas]
        CanvasOff[Offscreen Cache Canvas]
        SocketClient[Socket.io-Client]
        
        UI --> CanvasOn
        CanvasOn -- Render complete strokes --> CanvasOff
    end

    subgraph Server [Node.js + Express]
        SocketServer[Socket.io Server]
        RoomStore[(In-Memory Room Store)]
        StaticServer[Express Static Server]
        
        SocketServer <--> RoomStore
    end

    SocketClient <-->|WebSockets| SocketServer
    StaticServer -.->|Serves compiled JS/HTML| Client
```

### Flow of Data
1. **Drawing Events**: Local strokes trigger `stroke-start`, `stroke-point`, and `stroke-end` event streams, which broadcast point coordinates in real-time.
2. **Cursor Events**: Pointer positions are tracked locally and emitted dynamically to other clients in the room.
3. **Undo/Redo Actions**: History state is managed by the server. If a client triggers undo, the server updates the room history and tells all clients to remove the specific stroke by ID.
4. **Late Joiners**: On connection, the client receives the entire room's stroke history in chronological order, automatically syncing the state.

---

## ⚡ Performance Notes

Performance is critical for collaborative graphic tools. The following design choices ensure smooth rendering and minimal network overhead:

### 1. Throttled Outgoing Cursor Positions
- **Problem**: The browser triggers `pointermove` events up to 120+ times per second. Emitting every single position creates heavy socket queue bottlenecks.
- **Solution**: Outgoing cursor movements are throttled to a **30ms emit interval**. If the cursor has not moved or the timer hasn't elapsed, no packet is sent. This reduces network packet load by ~75% while maintaining visual fluidity.

### 2. Double-Layer Drawing Canvas (Offscreen Cache Layer)
- **Problem**: Redrawing thousands of historical coordinates on every single frame causes lag, dragging down the framerate.
- **Solution**: The canvas is split into two buffers:
  - **Offscreen Cache Canvas**: Draws all completed, non-deleted drawing lines once. It is only updated on new stroke completion, undo, redo, or canvas clears.
  - **Onscreen Visible Canvas**: Clears and draws the offscreen cached canvas using `ctx.drawImage` (takes almost 0ms), then draws only the active in-progress strokes and remote user cursors.

### 3. Batching Remote Stroke Rendering with `requestAnimationFrame`
- **Problem**: Synchronous redrawing on every incoming websocket event causes layout thrashing and limits frame rates.
- **Solution**: Incoming remote coordinates are written directly to a reference map. The actual drawing updates are batched together inside a continuous `requestAnimationFrame` loop running at 60fps, decoupling rendering calculations from network event frequencies.

---

## 🚀 Setup & Installation

Ensure you have **Node.js (v22+)** and **npm** installed.

### 1. Install dependencies
Run the installation script at the root directory:
```bash
npm run install-all
```

### 2. Start Local Development
Start both the React client and the Express backend server concurrently:
```bash
npm run dev
```
- Client runs on: `http://localhost:5173`
- Backend server runs on: `http://localhost:3001`

### 3. Build & Run Production Bundle
To build the client SPA and serve it directly from the backend server:
```bash
npm run build
npm start
```
- Serve Address: `http://localhost:3001`

---

## 🌐 Deploy to Render

The repository contains a `render.yaml` specification file to run as a single-process service.

1. Create a free account on [Render](https://render.com).
2. Click **New** -> **Web Service**.
3. Link your public GitHub repository: `https://github.com/Naman477/flam-realtime-canvas`.
4. Render will auto-detect the `render.yaml` configuration:
   - **Build Command**: `npm run install-all && npm run build`
   - **Start Command**: `npm start`
5. Click **Deploy Web Service**.

---

## 🛠️ Productionizing Further

For scaling this assignment to support a production service with millions of active users:
1. **Distributed States via Redis**: Replace the in-memory `Map` store in `server.js` with a centralized Redis instance using `socket.io-redis` adapter. This allows the backend to scale horizontally across multiple instances without losing room history.
2. **User Authentication**: Add JWT authentication or OAuth checkouts before letting users connect to a room, securing drafting boards against unauthorized access.
3. **Socket Rate Limiting**: Apply connection limits and message budget windows per socket connection to prevent canvas flood attacks.
4. **Canvas Compression**: Store points as compact delta byte arrays rather than JSON float strings over WebSockets to save bandwidth.
