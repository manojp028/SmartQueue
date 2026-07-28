import React, { useState, useEffect, useRef } from 'react';
import { useQueue } from '../../hooks/useQueue';
import { useSocket } from '../../hooks/useSocket';
import { formatMinutes } from '../../utils/formatters';
import { Tv, Volume2, VolumeX, Radio, Sparkles } from 'lucide-react';

export const LiveDisplayPage = () => {
  const { queues, fetchQueues, activeTokens, fetchQueueTokens } = useQueue();
  const { joinQueue, leaveQueue, socket } = useSocket();

  const [selectedQueueId, setSelectedQueueId] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [calledAlert, setCalledAlert] = useState(null);

  useEffect(() => {
    fetchQueues();
  }, [fetchQueues]);

  useEffect(() => {
    if (queues.length > 0 && !selectedQueueId) {
      setSelectedQueueId(queues[0]._id);
    }
  }, [queues, selectedQueueId]);

  useEffect(() => {
    if (selectedQueueId) {
      joinQueue(selectedQueueId);
      fetchQueueTokens(selectedQueueId);
      return () => leaveQueue(selectedQueueId);
    }
  }, [selectedQueueId, joinQueue, leaveQueue, fetchQueueTokens]);

  const currentQueue = queues.find((q) => q._id === selectedQueueId) || queues[0];

  const calledTokens = activeTokens.filter((t) => t.status === 'CALLED' || t.status === 'SERVING');
  const activeNowServing = calledTokens[0];
  const upcomingTokens = activeTokens.filter((t) => t.status === 'WAITING').slice(0, 6);

  // Web Speech API Voice Announcement on CALLED event
  useEffect(() => {
    if (!socket) return;

    const handleTokenStatusChanged = (payload) => {
      if (payload.status === 'CALLED') {
        const tokenNum = payload.token?.tokenNumber || payload.tokenId;
        setCalledAlert(tokenNum);
        
        if (soundEnabled && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(`Ticket number ${tokenNum}, please proceed to counter now.`);
          utterance.rate = 0.9;
          utterance.pitch = 1.0;
          window.speechSynthesis.speak(utterance);
        }

        setTimeout(() => setCalledAlert(null), 8000);
      }
    };

    socket.on('tokenStatusChanged', handleTokenStatusChanged);
    return () => socket.off('tokenStatusChanged', handleTokenStatusChanged);
  }, [socket, soundEnabled]);

  return (
    <div style={{ background: '#05070e', minHeight: 'calc(100vh - 120px)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-color)', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Top Header & Queue Switcher Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.65rem', borderRadius: 'var(--radius-md)', background: 'linear-gradient(135deg, var(--primary), var(--accent))', color: 'white' }}>
            <Tv size={28} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 900, letterSpacing: '-0.02em', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              PUBLIC LIVE QUEUE DISPLAY
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Real-time automated audio & visual announcement display board</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <select
            className="input-field"
            value={selectedQueueId}
            onChange={(e) => setSelectedQueueId(e.target.value)}
            style={{ width: 'auto', minWidth: '220px', background: '#0f172a' }}
          >
            {queues.map((q) => (
              <option key={q._id} value={q._id}>{q.queueName}</option>
            ))}
          </select>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`btn ${soundEnabled ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.6rem 1rem' }}
          >
            {soundEnabled ? <><Volume2 size={18} /> Audio Announcements ON</> : <><VolumeX size={18} /> Muted</>}
          </button>
        </div>
      </div>

      {/* Main TV Announcement Screen */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem', flex: 1 }}>
        
        {/* Giant NOW SERVING Ticket Display */}
        <div
          className="glass-card animate-glow"
          style={{
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(99, 102, 241, 0.15))',
            border: '2px solid var(--primary)',
            borderRadius: 'var(--radius-xl)',
            padding: '3rem 2rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justify: 'center',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <div style={{ position: 'absolute', top: '24px', left: '24px', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--success-bg)', color: 'var(--success)', padding: '0.35rem 0.85rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase' }}>
            <Radio size={14} className="animate-glow" /> NOW SERVING COUNTER #1
          </div>

          {!activeNowServing ? (
            <div style={{ padding: '4rem 1rem' }}>
              <Sparkles size={48} style={{ color: 'var(--text-dim)', marginBottom: '1rem' }} />
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--text-dim)' }}>
                NO TICKET CALLED
              </div>
              <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Waiting for counter staff to call the next ticket number...</p>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em', color: 'var(--accent)', marginBottom: '0.5rem' }}>
                CURRENT TICKET NUMBER
              </div>
              <div style={{ fontSize: '7.5rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'white', lineHeight: 1, textShadow: '0 0 40px var(--primary-glow)' }}>
                {activeNowServing.tokenNumber}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '1.5rem' }}>
                Customer: {activeNowServing.customerName}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: UPCOMING NEXT LIST */}
        <div className="glass-card" style={{ padding: '1.75rem 1.5rem', display: 'flex', flexDirection: 'column' }}>
          <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              NEXT IN LINE ({upcomingTokens.length})
            </h3>
          </div>

          {upcomingTokens.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              No upcoming tickets in line.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {upcomingTokens.map((t, idx) => (
                <div
                  key={t._id}
                  style={{
                    background: 'rgba(15, 23, 42, 0.6)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justify: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div style={{ fontWeight: 800, color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                      #{idx + 1}
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--text-main)' }}>
                      {t.tokenNumber}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)' }}>
                    {formatMinutes(t.estimatedWaitTime)}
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
