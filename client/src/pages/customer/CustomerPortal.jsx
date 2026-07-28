import React, { useState, useEffect } from 'react';
import { useQueue } from '../../hooks/useQueue';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { formatMinutes, getStatusBadgeClass } from '../../utils/formatters';
import { Ticket, Clock, Users, CheckCircle, AlertCircle, XCircle, RefreshCw } from 'lucide-react';

export const CustomerPortal = () => {
  const { user } = useAuth();
  const { queues, fetchQueues, bookToken, myToken, updateTokenStatus, loading, error } = useQueue();
  const { joinQueue, leaveQueue } = useSocket();

  const [selectedQueueId, setSelectedQueueId] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [booking, setBooking] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    fetchQueues();
  }, [fetchQueues]);

  // Join socket room for real-time updates when a queue is selected
  useEffect(() => {
    if (selectedQueueId) {
      joinQueue(selectedQueueId);
      return () => leaveQueue(selectedQueueId);
    }
  }, [selectedQueueId, joinQueue, leaveQueue]);

  const activeQueue = queues.find((q) => q._id === selectedQueueId) || queues[0];

  const handleBook = async (e) => {
    e.preventDefault();
    const targetQueueId = selectedQueueId || queues[0]?._id;
    if (!targetQueueId) {
      setLocalError('No queue available for booking.');
      return;
    }

    try {
      setBooking(true);
      setLocalError('');
      await bookToken(targetQueueId, {
        customerName: user?.name || 'Customer',
        customerPhone: customerPhone || '9999999999'
      });
    } catch (err) {
      setLocalError(err.message);
    } finally {
      setBooking(false);
    }
  };

  const handleCancelTicket = async () => {
    if (!myToken) return;
    if (window.confirm('Are you sure you want to cancel your digital ticket booking?')) {
      try {
        await updateTokenStatus(myToken._id, 'CANCELLED');
      } catch (err) {
        alert(err.message);
      }
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '2rem' }}>
      
      {/* Left Column: Book Digital Ticket Form */}
      <div>
        <div className="glass-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-glow)', color: 'var(--primary)' }}>
              <Ticket size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Book Digital Queue Ticket</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Get in line digitally without standing in queue</p>
            </div>
          </div>

          {(error || localError) && (
            <div style={{ background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid rgba(239,68,68,0.3)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} />
              <span>{localError || error}</span>
            </div>
          )}

          {queues.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)' }}>
              <RefreshCw size={24} className="animate-glow" style={{ marginBottom: '0.5rem' }} />
              <p>Loading active queues...</p>
            </div>
          ) : (
            <form onSubmit={handleBook}>
              <div className="input-group">
                <label className="input-label">Select Service Queue</label>
                <select
                  className="input-field"
                  value={selectedQueueId || (queues[0]?._id ?? '')}
                  onChange={(e) => setSelectedQueueId(e.target.value)}
                >
                  {queues.map((q) => (
                    <option key={q._id} value={q._id}>
                      {q.queueName} — [{q.queueStatus}] ({q.currentWaitingCount || 0} waiting)
                    </option>
                  ))}
                </select>
              </div>

              {activeQueue && (
                <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Service Type:</span>
                    <strong style={{ color: 'var(--text-main)' }}>{activeQueue.serviceType}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Operating Hours:</span>
                    <strong style={{ color: 'var(--text-main)' }}>{activeQueue.openingTime || '09:00'} - {activeQueue.closingTime || '17:00'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Est. Service Duration:</span>
                    <strong style={{ color: 'var(--accent)' }}>{activeQueue.averageServiceTime || 10} mins / ticket</strong>
                  </div>
                </div>
              )}

              <div className="input-group">
                <label className="input-label">Customer Mobile Number</label>
                <input
                  type="tel"
                  className="input-field"
                  placeholder="e.g. 9876543210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={booking || activeQueue?.queueStatus !== 'OPEN'}
                style={{ width: '100%', padding: '0.85rem', marginTop: '0.5rem' }}
              >
                {booking ? (
                  'Allocating Ticket...'
                ) : activeQueue?.queueStatus !== 'OPEN' ? (
                  `Queue is currently ${activeQueue?.queueStatus || 'CLOSED'}`
                ) : (
                  <>Book Queue Ticket Now</>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Right Column: Live Ticket & Queue Monitor */}
      <div>
        <div className="glass-card" style={{ padding: '2rem', height: '100%' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Your Active Ticket</h3>
            {myToken && (
              <span className={`badge ${getStatusBadgeClass(myToken.status)}`}>
                {myToken.status}
              </span>
            )}
          </div>

          {!myToken ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--text-muted)' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: 'var(--text-dim)' }}>
                <Ticket size={32} />
              </div>
              <h4 style={{ fontSize: '1.1rem', color: 'var(--text-main)', marginBottom: '0.4rem' }}>No Active Ticket Booked</h4>
              <p style={{ fontSize: '0.875rem' }}>Select a queue on the left and click "Book Queue Ticket" to join the digital queue line.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Ticket Card Display */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(6,182,212,0.1))',
                  border: '1.5px solid var(--primary-glow)',
                  borderRadius: 'var(--radius-xl)',
                  padding: '2rem 1.5rem',
                  textAlign: 'center',
                  boxShadow: 'var(--shadow-glow)',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                  Ticket Number
                </div>
                <div style={{ fontSize: '3.5rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'white', letterSpacing: '-0.03em' }}>
                  {myToken.tokenNumber}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px dashed var(--border-color)' }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Est. Wait Time</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent)', marginTop: '0.2rem' }}>
                      {formatMinutes(myToken.estimatedWaitTime)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Position in Line</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--success)', marginTop: '0.2rem' }}>
                      #{myToken.sequenceNumber || 1}
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Alert Banner */}
              {myToken.status === 'CALLED' && (
                <div className="animate-glow" style={{ background: 'var(--warning-bg)', border: '1px solid var(--warning)', padding: '1rem', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--warning)' }}>
                  <strong>🎉 YOUR TURN! PLEASE PROCEED TO COUNTER NOW!</strong>
                </div>
              )}

              {myToken.status === 'SERVING' && (
                <div style={{ background: 'var(--success-bg)', border: '1px solid var(--success)', padding: '1rem', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--success)' }}>
                  <strong>✅ Currently being served at counter.</strong>
                </div>
              )}

              {/* Actions */}
              {['WAITING', 'CALLED'].includes(myToken.status) && (
                <button
                  onClick={handleCancelTicket}
                  className="btn btn-danger"
                  style={{ width: '100%', padding: '0.75rem' }}
                >
                  <XCircle size={18} /> Cancel My Ticket
                </button>
              )}
            </div>
          )}

        </div>
      </div>

    </div>
  );
};
