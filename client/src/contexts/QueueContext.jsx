import React, { createContext, useState, useCallback, useEffect } from 'react';
import { queueService } from '../services/queueService';
import { tokenService } from '../services/tokenService';
import { useSocket } from '../hooks/useSocket';

export const QueueContext = createContext(null);

export const QueueProvider = ({ children }) => {
  const { socket } = useSocket();
  const [queues, setQueues] = useState([]);
  const [selectedQueue, setSelectedQueue] = useState(null);
  const [activeTokens, setActiveTokens] = useState([]);
  const [myToken, setMyToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchQueues = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await queueService.getQueues();
      setQueues(data.queues || []);
      return data.queues;
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch queues.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchQueueTokens = useCallback(async (queueId) => {
    try {
      setError(null);
      const data = await queueService.getQueueTokens(queueId);
      setActiveTokens(data.tokens || []);
      return data.tokens;
    } catch (err) {
      console.error('Fetch tokens error:', err);
    }
  }, []);

  const bookToken = async (queueId, tokenData) => {
    try {
      setError(null);
      const data = await queueService.bookToken(queueId, tokenData);
      setMyToken(data.token);
      await fetchQueues();
      await fetchQueueTokens(queueId);
      return data.token;
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to book ticket.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const updateTokenStatus = async (tokenId, status) => {
    try {
      setError(null);
      const data = await tokenService.updateTokenStatus(tokenId, { status });
      if (selectedQueue) {
        await fetchQueueTokens(selectedQueue._id);
      }
      return data.token;
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update ticket status.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const updateQueueStatus = async (queueId, status) => {
    try {
      setError(null);
      const data = await queueService.updateQueue(queueId, { queueStatus: status });
      setQueues((prev) =>
        prev.map((q) => (q._id === queueId ? { ...q, queueStatus: status } : q))
      );
      if (selectedQueue?._id === queueId) {
        setSelectedQueue((prev) => ({ ...prev, queueStatus: status }));
      }
      return data.queue;
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update queue status.';
      setError(msg);
      throw new Error(msg);
    }
  };

  // Real-time socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleQueueUpdated = () => {
      fetchQueues();
      if (selectedQueue) {
        fetchQueueTokens(selectedQueue._id);
      }
    };

    const handleTokenStatusChanged = (payload) => {
      fetchQueues();
      if (selectedQueue) {
        fetchQueueTokens(selectedQueue._id);
      }
      if (myToken && (myToken._id === payload.tokenId || myToken._id === payload.token?._id)) {
        setMyToken((prev) => ({ ...prev, status: payload.status }));
      }
    };

    socket.on('queueUpdated', handleQueueUpdated);
    socket.on('tokenStatusChanged', handleTokenStatusChanged);
    socket.on('queueStatusChanged', handleQueueUpdated);

    return () => {
      socket.off('queueUpdated', handleQueueUpdated);
      socket.off('tokenStatusChanged', handleTokenStatusChanged);
      socket.off('queueStatusChanged', handleQueueUpdated);
    };
  }, [socket, selectedQueue, myToken, fetchQueues, fetchQueueTokens]);

  return (
    <QueueContext.Provider
      value={{
        queues,
        selectedQueue,
        setSelectedQueue,
        activeTokens,
        myToken,
        setMyToken,
        loading,
        error,
        fetchQueues,
        fetchQueueTokens,
        bookToken,
        updateTokenStatus,
        updateQueueStatus
      }}
    >
      {children}
    </QueueContext.Provider>
  );
};
