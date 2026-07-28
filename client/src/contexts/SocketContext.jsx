import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../hooks/useAuth';
import { SOCKET_URL } from '../utils/constants';

export const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user, accessToken } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [activeRooms, setActiveRooms] = useState([]);
  const [lastNotification, setLastNotification] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    // Initialize Socket.IO connection with JWT handshake header
    const newSocket = io(SOCKET_URL, {
      extraHeaders: {
        authorization: `Bearer ${accessToken}`
      },
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000
    });

    socketRef.current = newSocket;

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log(`Socket.IO Connected: ID [${newSocket.id}]`);
    });

    newSocket.on('disconnect', (reason) => {
      setIsConnected(false);
      console.log(`Socket.IO Disconnected: ${reason}`);
    });

    newSocket.on('connect_error', (err) => {
      console.warn(`Socket.IO Connection Error: ${err.message}`);
    });

    newSocket.on('joinedRoom', ({ room }) => {
      setActiveRooms((prev) => [...new Set([...prev, room])]);
    });

    newSocket.on('leftRoom', ({ room }) => {
      setActiveRooms((prev) => prev.filter((r) => r !== room));
    });

    newSocket.on('notification', (notif) => {
      setLastNotification(notif);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [user, accessToken]);

  const joinQueue = useCallback((queueId) => {
    if (socketRef.current && queueId) {
      socketRef.current.emit('joinQueue', { queueId });
    }
  }, []);

  const leaveQueue = useCallback((queueId) => {
    if (socketRef.current && queueId) {
      socketRef.current.emit('leaveQueue', { queueId });
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        activeRooms,
        lastNotification,
        joinQueue,
        leaveQueue
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
