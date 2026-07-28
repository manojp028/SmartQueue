import React, { useState, useEffect } from 'react';
import { useQueue } from '../../hooks/useQueue';
import { queueService } from '../../services/queueService';
import { Shield, Plus, Settings, Trash2, Layers, Clock, Users, BarChart2 } from 'lucide-react';
import { getStatusBadgeClass } from '../../utils/formatters';

export const AdminDashboard = () => {
  const { queues, fetchQueues, updateQueueStatus } = useQueue();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form State
  const [queueName, setQueueName] = useState('');
  const [serviceType, setServiceType] = useState('GENERAL');
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('17:00');
  const [maximumCapacity, setMaximumCapacity] = useState(100);
  const [averageServiceTime, setAverageServiceTime] = useState(10);

  useEffect(() => {
    fetchQueues();
  }, [fetchQueues]);

  const handleCreateQueue = async (e) => {
    e.preventDefault();
    if (!queueName) {
      setErrorMsg('Queue Name is required.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      await queueService.createQueue({
        queueName,
        serviceType,
        openingTime,
        closingTime,
        maximumCapacity: Number(maximumCapacity),
        averageServiceTime: Number(averageServiceTime)
      });

      setShowModal(false);
      setQueueName('');
      await fetchQueues();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteQueue = async (id) => {
    if (window.confirm('Are you sure you want to delete this Queue configuration?')) {
      try {
        await queueService.deleteQueue(id);
        await fetchQueues();
      } catch (err) {
        alert(err.response?.data?.message || err.message);
      }
    }
  };

  const totalWaiting = queues.reduce((acc, q) => acc + (q.currentWaitingCount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Admin Title & Quick Metrics Bar */}
      <div className="glass-card" style={{ padding: '1.5rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.65rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-glow)', color: 'var(--primary)' }}>
            <Shield size={26} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Admin System Controls</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Configure digital queues, capacities, service rules, and schedules</p>
          </div>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="btn btn-primary"
          style={{ padding: '0.75rem 1.25rem' }}
        >
          <Plus size={18} /> Create New Queue
        </button>
      </div>

      {/* Analytics KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-card" style={{ padding: '1.25rem 1.5rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Total Active Queues</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-main)' }}>{queues.length}</div>
        </div>
        <div className="glass-card" style={{ padding: '1.25rem 1.5rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Total Customers Waiting</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent)' }}>{totalWaiting}</div>
        </div>
        <div className="glass-card" style={{ padding: '1.25rem 1.5rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Avg Service Duration</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--success)' }}>10 mins</div>
        </div>
      </div>

      {/* Queue Configurations Table */}
      <div className="glass-card" style={{ padding: '2rem' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1.25rem' }}>System Queue Configurations</h3>

        {queues.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
            No queue configurations configured yet. Click "Create New Queue" above to start.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Queue Name</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Service Type</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Operating Hours</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Capacity</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Waiting</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {queues.map((q) => (
                  <tr key={q._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>{q.queueName}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-muted)' }}>{q.serviceType}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-muted)' }}>{q.openingTime || '09:00'} - {q.closingTime || '17:00'}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-muted)' }}>{q.maximumCapacity || 100}</td>
                    <td style={{ padding: '1rem', fontWeight: 700, color: 'var(--accent)' }}>{q.currentWaitingCount || 0}</td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${getStatusBadgeClass(q.queueStatus)}`}>{q.queueStatus}</span>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        onClick={() => handleDeleteQueue(q._id)}
                        className="btn btn-danger"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for Creating New Queue */}
      {showModal && (
        <div style={{ fixed: true, position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
          <div className="glass-card" style={{ maxWidth: '520px', width: '100%', padding: '2rem', borderRadius: 'var(--radius-xl)' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem' }}>Configure New Queue</h3>

            {errorMsg && (
              <div style={{ background: 'var(--danger-bg)', color: 'var(--danger)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateQueue}>
              <div className="input-group">
                <label className="input-label">Queue Name</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Main Consultation OPD Queue"
                  value={queueName}
                  onChange={(e) => setQueueName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="input-group">
                  <label className="input-label">Service Category</label>
                  <select className="input-field" value={serviceType} onChange={(e) => setServiceType(e.target.value)}>
                    <option value="GENERAL">General</option>
                    <option value="EXPRESS">Express Line</option>
                    <option value="VIP">Priority / VIP</option>
                    <option value="BILLING">Billing Counter</option>
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Avg Duration (mins)</label>
                  <input
                    type="number"
                    className="input-field"
                    value={averageServiceTime}
                    onChange={(e) => setAverageServiceTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="input-group">
                  <label className="input-label">Opening Hours</label>
                  <input
                    type="time"
                    className="input-field"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Closing Hours</label>
                  <input
                    type="time"
                    className="input-field"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Maximum Daily Ticket Capacity</label>
                <input
                  type="number"
                  className="input-field"
                  value={maximumCapacity}
                  onChange={(e) => setMaximumCapacity(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading}
                  style={{ flex: 1 }}
                >
                  {loading ? 'Saving...' : 'Save Queue Config'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
