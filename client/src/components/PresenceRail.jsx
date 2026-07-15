import React from 'react';

export default function PresenceRail({ users, currentUser }) {
  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div style={styles.container}>
      {/* Live Counter Badge */}
      <div style={styles.liveIndicator}>
        <span style={styles.pulseDot}></span>
        <span style={styles.liveText}>
          {users.length} {users.length === 1 ? 'ACTIVE' : 'ACTIVE'}
        </span>
      </div>

      {/* Avatar Stack */}
      <div style={styles.avatarStack}>
        {users.map((user, index) => {
          const initials = getInitials(user.name);
          const isSelf = currentUser && user.id === currentUser.id;
          
          return (
            <div
              key={user.id}
              style={{
                ...styles.avatarChip,
                backgroundColor: user.color,
                zIndex: users.length - index,
                transform: `translateX(-${index * 8}px)`
              }}
              title={user.name + (isSelf ? ' (You)' : '')}
            >
              <span style={styles.avatarText}>{initials}</span>
              {/* Highlight current user with a subtle border */}
              {isSelf && <div style={styles.selfBorder}></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  container: {
    position: 'absolute',
    top: '20px',
    right: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    zIndex: 100,
    backgroundColor: '#1D2027',
    border: '1px solid #2A2E38',
    borderRadius: '8px',
    padding: '6px 12px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)',
  },
  liveIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginRight: '4px',
  },
  pulseDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: '#2DD4BF', // teal active indicator
    boxShadow: '0 0 8px #2DD4BF',
    animation: 'pulse 2s infinite ease-in-out',
  },
  liveText: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#8B8F9C',
    letterSpacing: '0.5px',
  },
  avatarStack: {
    display: 'flex',
    alignItems: 'center',
    // Compensation for the negative transform on stack chips
    marginRight: '-4px', 
  },
  avatarChip: {
    position: 'relative',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #1D2027',
    cursor: 'default',
    transition: 'transform 0.2s ease, z-index 0.2s',
    animation: 'fadeIn 0.3s ease-out forwards',
  },
  avatarText: {
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#14161B',
  },
  selfBorder: {
    position: 'absolute',
    top: '-3px',
    left: '-3px',
    right: '-3px',
    bottom: '-3px',
    border: '1.5px dashed #EDEDF0',
    borderRadius: '50%',
    pointerEvents: 'none',
  }
};

// Inject critical animations dynamically
const styleTag = document.createElement('style');
styleTag.innerHTML = `
  @keyframes pulse {
    0%, 100% { opacity: 0.4; transform: scale(0.9); }
    50% { opacity: 1; transform: scale(1.1); }
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; }
  }
`;
document.head.appendChild(styleTag);
