import React, { useState, useEffect, useCallback } from 'react';
import { useQueue } from '../../hooks/useQueue';
import { useSocket } from '../../hooks/useSocket';
import { formatMinutes, formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { Play, Pause, BellRing, CheckCircle, SkipForward, Users, Clock, AlertTriangle, Layers } from 'lucide-react';

export const StaffDashboard = () => {
  const { queues, fetchQueues, activeTokens, fetchQueueTokens, updateTokenStatus, updateQueueStatus, loading } = useQueue();
  const { joinQueue, leaveQueue } = useSocket();

  const [selectedQueueId, setSelectedQueueId] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchQueues();
  }, [fetchQueues]);

  // Set default queue when list loads
  useEffect(() => {
    if (queues.length > 0 && !selectedQueueId) {
      setSelectedQueueId(queues[0]._id);
    }
  }, [queues, selectedQueueId]);

  // Join queue room on select
  useEffect(() => {
    if (selectedQueueId) {
      joinQueue(selectedQueueId);
      fetchQueueTokens(selectedQueueId);
      return () => leaveQueue(selectedQueueId);
    }
  }, [selectedQueueId, joinQueue, leaveQueue, fetchQueueTokens]);

  const currentQueue = queues.find((q) => q._id === selectedQueueId) || queues[0];

  const waitingTokens = activeTokens.filter((t) => t.status === 'WAITING');
  const activeServingToken = activeTokens.find((t) => ['CALLED', 'SERVING'].includes(t.status));

  // 1. Call Next Token
  const handleCallNext = async () => {
    if (waitingTokens.length === 0) {
      alert('No customers waiting in line.');
      return;
    }
    const nextToken = waitingTokens[0];
    try {
      setActionLoading(true);
      await updateTokenStatus(nextToken._id, 'CALLED');
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // 2. Status Transitions (Serve, Complete, Skip)
  const handleStatusChange = async (tokenId, newStatus) => {
    try {
      setActionLoading(true);
      await updateTokenStatus(tokenId, newStatus);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // 3. Pause / Resume Queue
  const handleToggleQueueStatus = async () => {
    if (!currentQueue) return;
    const newStatus = currentQueue.queueStatus === 'OPEN' ? 'PAUSED' : 'OPEN';
    try {
      setActionLoading(true);
      await updateQueueStatus(currentQueue._id, newStatus);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Header & Queue Counter Selector */}
      <div className="glass-card" style={{ padding: '1.5rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.65rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-glow)', color: 'var(--primary)' }}>
            <Layers size={26} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Staff Counter Dashboard</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Call, serve, and manage live queue ticket streams</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <select
            className="input-field"
            value={selectedQueueId}
            onChange={(e) => setSelectedQueueId(e.target.value)}
            style={{ width: 'auto', minWidth: '240px' }}
          >
            {queues.map((q) => (
              <option key={q._id} value={q._id}>
                {q.queueName} [{q.queueStatus}]
              </option>
            ))}
          </select>

          {currentQueue && (
            <button
              onClick={handleToggleQueueStatus}
              className={`btn ${currentQueue.queueStatus === 'OPEN' ? 'btn-warning' : 'btn-success'}`}
              disabled={actionLoading}
            >
              {currentQueue.queueStatus === 'OPEN' ? (
                <><Pause size={18} /> Pause Queue</>
              ) : (
                <><Play size={18} /> Resume Queue</>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Staff Workstation Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        
        {/* Left Card: Currently Serving Counter Control */}
        <div className="glass-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Active Window Counter
              </span>
              {activeServingToken && (
                <span className={`badge ${getStatusBadgeClass(activeServingToken.status)}`}>
                  {activeServingToken.status}
                </span>
              )}
            </div>

            {!activeServingToken ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.5rem' }}>
                  COUNTER IDLE
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  No active customer at counter. Click "Call Next Ticket" to invite the next waiting customer.
                </p>
              </div>
            ) : (
              <div style={{ textAlign: 'center', background: 'rgba(15, 23, 42, 0.6)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '2rem 1rem', marginBottom: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Ticket Number</div>
                <div style={{ fontSize: '4rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--primary)', letterSpacing: '-0.02em' }}>
                  {activeServingToken.tokenNumber}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.5rem' }}>
                  {activeServingToken.customerName}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Phone: {activeServingToken.customerPhone}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button
              onClick={handleCallNext}
              className="btn btn-primary"
              disabled={actionLoading || waitingTokens.length === 0 || currentQueue?.queueStatus !== 'OPEN'}
              style={{ width: '100%', padding: '0.9rem', fontSize: '1rem' }}
            >
              <BellRing size={20} /> Call Next Ticket ({waitingTokens.length} waiting)
            </button>

            {activeServingToken && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                {activeServingToken.status === 'CALLED' && (
                  <button
                    onClick={() => handleStatusChange(activeServingToken._id, 'SERVING')}
                    className="btn btn-success"
                    disabled={actionLoading}
                    style={{ fontSize: '0.8rem', padding: '0.6rem 0.4rem' }}
                  >
                    <Play size={14} /> Start Service
                  </button>
                )}

                <button
                  onClick={() => handleStatusChange(activeServingToken._id, 'COMPLETED')}
                  className="btn btn-success"
                  disabled={actionLoading}
                  style={{ fontSize: '0.8rem', padding: '0.6rem 0.4rem' }}
                >
                  <CheckCircle size={14} /> Complete
                </button>

                <button
                  onClick={() => handleStatusChange(activeServingToken._id, 'MISSED')}
                  className="btn btn-warning"
                  disabled={actionLoading}
                  style={{ fontSize: '0.8rem', padding: '0.6rem 0.4rem' }}
                >
                  <SkipForward size={14} /> Skip / Absent
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Card: Waiting List Queue */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Waiting Customers ({waitingTokens.length})</h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Auto-syncing via Socket.IO</span>
          </div>

          {waitingTokens.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <Users size={32} style={{ marginBottom: '0.5rem', opacity: 0.4 }} />
              <p>Waiting queue is currently empty.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '420px', overflowY: 'auto', paddingRight: '0.25rem' }}>
              {waitingTokens.map((token, index) => (
                <div
                  key={token._id}
                  style={{
                    background: 'rgba(15, 23, 42, 0.6)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.85rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justify: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.85rem', color: 'var(--accent)' }}>
                      #{index + 1}
                    </div>
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                        {token.tokenNumber}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {token.customerName} ({token.customerPhone})
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Booked {formatDate(token.bookedAt)}
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)' }}>
                      Est: {formatMinutes(token.estimatedWaitTime)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
