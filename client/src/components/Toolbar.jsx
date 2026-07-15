import React, { useState } from 'react';
import { PenTool, Eraser, Undo2, Redo2, Trash2, Download, Check, X } from 'lucide-react';

const COLORS = [
  '#FF6B57', // coral
  '#2DD4BF', // teal
  '#8B7CF6', // violet
  '#F5B841', // gold
  '#4DA8FF', // sky
  '#F472B6'  // rose
];

export default function Toolbar({
  activeTool,
  setActiveTool,
  activeColor,
  setActiveColor,
  brushSize,
  setBrushSize,
  onUndo,
  onRedo,
  onClear,
  onExport
}) {
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const handleClearClick = () => {
    setShowConfirmClear(true);
  };

  const confirmClear = () => {
    onClear();
    setShowConfirmClear(false);
  };

  const cancelClear = () => {
    setShowConfirmClear(false);
  };

  return (
    <div style={styles.container}>
      {/* Confirm Clear Overlay/Tooltip */}
      {showConfirmClear && (
        <div style={styles.confirmBox}>
          <p style={styles.confirmText}>Clear canvas for all users?</p>
          <div style={styles.confirmActions}>
            <button
              onClick={confirmClear}
              style={{ ...styles.confirmBtn, ...styles.confirmBtnYes }}
              aria-label="Confirm clear canvas"
            >
              <Check size={14} />
              <span>Clear</span>
            </button>
            <button
              onClick={cancelClear}
              style={{ ...styles.confirmBtn, ...styles.confirmBtnNo }}
              aria-label="Cancel clear canvas"
            >
              <X size={14} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Pill Wrapper */}
      <div style={styles.toolbarPill}>
        {/* Tool Select: Pen / Eraser */}
        <div style={styles.section}>
          <button
            onClick={() => setActiveTool('pen')}
            style={{
              ...styles.toolBtn,
              ...(activeTool === 'pen' ? styles.activeToolBtn : {})
            }}
            title="Pen Tool"
            aria-label="Pen drawing tool"
          >
            <PenTool size={18} />
          </button>
          <button
            onClick={() => setActiveTool('eraser')}
            style={{
              ...styles.toolBtn,
              ...(activeTool === 'eraser' ? styles.activeToolBtn : {})
            }}
            title="Eraser Tool"
            aria-label="Eraser tool"
          >
            <Eraser size={18} />
          </button>
        </div>

        <div style={styles.divider}></div>

        {/* Color Palette (disabled when using eraser) */}
        <div style={styles.section}>
          {COLORS.map((color) => {
            const isSelected = activeColor === color && activeTool !== 'eraser';
            return (
              <button
                key={color}
                onClick={() => {
                  setActiveColor(color);
                  setActiveTool('pen'); // Swap to pen automatically when picking color
                }}
                style={{
                  ...styles.colorCircle,
                  backgroundColor: color,
                  transform: isSelected ? 'scale(1.25)' : 'scale(1)',
                  boxShadow: isSelected ? `0 0 10px ${color}` : 'none',
                  border: isSelected ? '2px solid #EDEDF0' : '1px solid rgba(0, 0, 0, 0.3)'
                }}
                title={`Color ${color}`}
                aria-label={`Select drawing color ${color}`}
              />
            );
          })}
        </div>

        <div style={styles.divider}></div>

        {/* Brush Size Slider */}
        <div style={styles.sliderSection}>
          <span style={styles.sliderLabel}>SIZE</span>
          <input
            type="range"
            min="1"
            max="40"
            value={brushSize}
            onChange={(e) => setBrushSize(parseInt(e.target.value))}
            style={styles.slider}
            title="Adjust Brush/Eraser Size"
            aria-label="Brush size adjustment slider"
          />
          <span style={styles.sliderValue}>{brushSize}px</span>
        </div>

        <div style={styles.divider}></div>

        {/* History Actions: Undo / Redo */}
        <div style={styles.section}>
          <button
            onClick={onUndo}
            style={styles.actionBtn}
            title="Undo"
            aria-label="Undo last stroke"
          >
            <Undo2 size={18} />
          </button>
          <button
            onClick={onRedo}
            style={styles.actionBtn}
            title="Redo"
            aria-label="Redo last undone stroke"
          >
            <Redo2 size={18} />
          </button>
        </div>

        <div style={styles.divider}></div>

        {/* Canvas Operations: Clear / Export */}
        <div style={styles.section}>
          <button
            onClick={handleClearClick}
            style={{ ...styles.actionBtn, ...styles.dangerBtn }}
            title="Clear Canvas"
            aria-label="Clear drawing canvas for all users"
          >
            <Trash2 size={18} />
          </button>
          <button
            onClick={onExport}
            style={styles.actionBtn}
            title="Export PNG"
            aria-label="Export drawing canvas as PNG image"
          >
            <Download size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    position: 'absolute',
    bottom: '30px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    width: 'auto',
    maxWidth: '90vw',
  },
  toolbarPill: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 32, 39, 0.85)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: '1px solid #2A2E38',
    borderRadius: '30px',
    padding: '8px 24px',
    gap: '16px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  section: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  divider: {
    width: '1px',
    height: '24px',
    backgroundColor: '#2A2E38',
  },
  toolBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#8B8F9C',
    cursor: 'pointer',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.2s, background-color 0.2s',
  },
  activeToolBtn: {
    color: '#EDEDF0',
    backgroundColor: '#2A2E38',
  },
  colorCircle: {
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    cursor: 'pointer',
    transition: 'transform 0.15s ease-out, border 0.15s',
    outline: 'none',
  },
  sliderSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  sliderLabel: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '9px',
    fontWeight: 'bold',
    color: '#8B8F9C',
    letterSpacing: '1px',
  },
  sliderValue: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: '11px',
    color: '#8B8F9C',
    minWidth: '32px',
    textAlign: 'right',
  },
  slider: {
    WebkitAppearance: 'none',
    width: '100px',
    height: '4px',
    borderRadius: '2px',
    background: '#2A2E38',
    outline: 'none',
    cursor: 'pointer',
  },
  actionBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#8B8F9C',
    cursor: 'pointer',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.2s, background-color 0.2s',
  },
  dangerBtn: {
    ':hover': {
      color: '#FF6B57',
    }
  },
  confirmBox: {
    backgroundColor: '#1D2027',
    border: '1px solid #FF6B57',
    borderRadius: '12px',
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
    animation: 'slideUp 0.2s ease-out',
  },
  confirmText: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '13px',
    fontWeight: '500',
    color: '#EDEDF0',
  },
  confirmActions: {
    display: 'flex',
    gap: '8px',
  },
  confirmBtn: {
    border: 'none',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '600',
    fontFamily: "'Space Grotesk', sans-serif",
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    transition: 'background-color 0.2s',
  },
  confirmBtnYes: {
    backgroundColor: '#FF6B57',
    color: '#14161B',
  },
  confirmBtnNo: {
    backgroundColor: '#2A2E38',
    color: '#EDEDF0',
  }
};

// Inject slider webkit styling and animation dynamically
const toolbarStyleTag = document.createElement('style');
toolbarStyleTag.innerHTML = `
  input[type=range]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #FF6B57;
    cursor: pointer;
    transition: transform 0.1s;
  }
  input[type=range]::-webkit-slider-thumb:hover {
    transform: scale(1.3);
  }
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;
document.head.appendChild(toolbarStyleTag);
