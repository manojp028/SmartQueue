import React, { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import SocketContext from './SocketContext.js';

export const SocketProvider = ({ children, token }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) {
      setError('Socket connection aborted: Auth token missing');
      return;
    }

    // 1. Initialize Socket client passing token inside handshake auth payload
    const socketInstance = io(process.env.REACT_APP_API_URL || 'http://localhost:5000', {
      auth: {
        token: `Bearer ${token}`
      },
      reconnectionAttempts: 5,   // Limit reconnection cycles
      reconnectionDelay: 2000,    // Delay 2s before retrying
      autoConnect: true
    });

    // 2. Bind connection lifecycle events
    socketInstance.on('connect', () => {
      setIsConnected(true);
      setError(null);
      console.log('Real-time socket client connected. ID:', socketInstance.id);
    });

    socketInstance.on('disconnect', (reason) => {
      setIsConnected(false);
      console.warn('Real-time socket disconnected. Reason:', reason);
      if (reason === 'io server disconnect') {
        // Server dropped connection explicitly. Needs manual reconnect.
        socketInstance.connect();
      }
    });

    socketInstance.on('connect_error', (err) => {
      setIsConnected(false);
      setError(`Connection failure: ${err.message}`);
      console.error('Socket handshake connection error:', err.message);
    });

    setSocket(socketInstance);

    // 3. Clean up on component unmount
    return () => {
      if (socketInstance) {
        socketInstance.disconnect();
      }
    };
  }, [token]);

  // Reusable action: Join a specific room
  const joinRoom = useCallback((roomName) => {
    if (socket && isConnected) {
      socket.emit('joinQueue', { queueId: roomName.replace('queue:', '') });
      console.log(`Dispatched join event for room ${roomName}`);
    }
  }, [socket, isConnected]);

  // Reusable action: Leave a specific room
  const leaveRoom = useCallback((roomName) => {
    if (socket && isConnected) {
      socket.emit('leaveQueue', { queueId: roomName.replace('queue:', '') });
      console.log(`Dispatched leave event for room ${roomName}`);
    }
  }, [socket, isConnected]);

  const value = {
    socket,
    isConnected,
    error,
    joinRoom,
    leaveRoom
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
