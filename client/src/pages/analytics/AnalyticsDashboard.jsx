import React, { useState, useEffect, useCallback } from 'react';
import { analyticsService } from '../../services/analyticsService';
import { useQueue } from '../../hooks/useQueue';
import { BarChart3, Download, Calendar, Users, Clock, TrendingUp, Zap, Shield, AlertCircle, RefreshCw } from 'lucide-react';
import { formatMinutes } from '../../utils/formatters';

export const AnalyticsDashboard = () => {
  const { queues, fetchQueues } = useQueue();

  const [preset, setPreset] = useState('7days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedQueueId, setSelectedQueueId] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Analytics State
  const [summary, setSummary] = useState(null);
  const [peakHours, setPeakHours] = useState(null);
  const [staffData, setStaffData] = useState([]);
  const [departmentData, setDepartmentData] = useState([]);

  // Compute date range based on preset
  const computeDates = useCallback((selectedPreset) => {
    const end = new Date();
    let start = new Date();

    if (selectedPreset === 'today') {
      start.setHours(0, 0, 0, 0);
    } else if (selectedPreset === 'yesterday') {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
    } else if (selectedPreset === '7days') {
      start.setDate(start.getDate() - 7);
    } else if (selectedPreset === '30days') {
      start.setDate(start.getDate() - 30);
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  }, []);

  useEffect(() => {
    fetchQueues();
    computeDates('7days');
  }, [fetchQueues, computeDates]);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');

      const params = {
        startDate,
        endDate,
        queueId: selectedQueueId || undefined
      };

      const [sumRes, peakRes, staffRes, deptRes] = await Promise.all([
        analyticsService.getSummary(params),
        analyticsService.getPeakHours(params),
        analyticsService.getStaffAnalytics(params),
        analyticsService.getDepartmentAnalytics(params)
      ]);

      setSummary(sumRes.summary);
      setPeakHours(peakRes.peakHours);
      setStaffData(staffRes.staff || []);
      setDepartmentData(deptRes.departments || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load analytics records.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, selectedQueueId]);

  useEffect(() => {
    if (startDate && endDate) {
      loadAnalytics();
    }
  }, [startDate, endDate, selectedQueueId, loadAnalytics]);

  const handlePresetChange = (p) => {
    setPreset(p);
    if (p !== 'custom') {
      computeDates(p);
    }
  };

  const handleExportCSV = async () => {
    try {
      await analyticsService.exportCSVReport({ startDate, endDate, queueId: selectedQueueId });
    } catch (err) {
      alert('Failed to generate CSV export.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Header & Export Bar */}
      <div className="glass-card" style={{ padding: '1.5rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.65rem', borderRadius: 'var(--radius-md)', background: 'linear-gradient(135deg, var(--primary), var(--accent))', color: 'white' }}>
            <BarChart3 size={26} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Real-Time Queue Analytics & Intelligence</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>MongoDB aggregation engine insights & operational performance benchmarks</p>
          </div>
        </div>

        <button
          onClick={handleExportCSV}
          className="btn btn-primary"
          style={{ padding: '0.7rem 1.2rem' }}
        >
          <Download size={18} /> Export CSV Report
        </button>
      </div>

      {/* Time-Series Filter Bar */}
      <div className="glass-card" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: '0.5rem' }}>Preset Ranges:</span>
          {['today', 'yesterday', '7days', '30days', 'custom'].map((p) => (
            <button
              key={p}
              onClick={() => handlePresetChange(p)}
              className={`btn ${preset === p ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem', textTransform: 'capitalize' }}
            >
              {p === '7days' ? 'Last 7 Days' : p === '30days' ? 'Last 30 Days' : p}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select
            className="input-field"
            value={selectedQueueId}
            onChange={(e) => setSelectedQueueId(e.target.value)}
            style={{ width: 'auto', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
          >
            <option value="">All Service Queues</option>
            {queues.map((q) => (
              <option key={q._id} value={q._id}>{q.queueName}</option>
            ))}
          </select>

          {preset === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="date"
                className="input-field"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
              />
              <span style={{ color: 'var(--text-dim)' }}>to</span>
              <input
                type="date"
                className="input-field"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
              />
            </div>
          )}

          <button onClick={loadAnalytics} className="btn btn-secondary" style={{ padding: '0.5rem 0.75rem' }}>
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ background: 'var(--danger-bg)', color: 'var(--danger)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(239,68,68,0.3)' }}>
          {errorMsg}
        </div>
      )}

      {/* KPI Cards Row */}
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
              <span>TOTAL ISSUED</span>
              <Users size={18} style={{ color: 'var(--primary)' }} />
            </div>
            <div style={{ fontSize: '2.25rem', fontWeight: 900, color: 'white' }}>{summary.totalTokens}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>Real tickets issued</div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
              <span>ACTIVE WAITING</span>
              <Zap size={18} style={{ color: 'var(--warning)' }} />
            </div>
            <div style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--warning)' }}>{summary.activeTokens}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>Currently in queue</div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
              <span>AVG WAIT TIME</span>
              <Clock size={18} style={{ color: 'var(--accent)' }} />
            </div>
            <div style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--accent)' }}>{formatMinutes(summary.avgWaitTimeMins)}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>Time to counter</div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
              <span>AVG SERVICE DURATION</span>
              <Clock size={18} style={{ color: 'var(--success)' }} />
            </div>
            <div style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--success)' }}>{formatMinutes(summary.avgServiceTimeMins)}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>Window transaction time</div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
              <span>COMPLETION RATE</span>
              <TrendingUp size={18} style={{ color: 'var(--primary)' }} />
            </div>
            <div style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--primary)' }}>{summary.completionRate}%</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>{summary.completedTokens} completed tickets</div>
          </div>
        </div>
      )}

      {/* Main Charts & Visualizations Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        
        {/* Peak Hours Arrival Heatmap / Bar Chart */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Hourly Customer Arrival Patterns</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Peak rush hour detection & hourly ticket volume</p>
            </div>
            {peakHours?.rushHour && (
              <span className="badge badge-called" style={{ fontSize: '0.75rem' }}>
                RUSH HOUR: {peakHours.rushHour}
              </span>
            )}
          </div>

          {!peakHours?.hourlyBreakdown || peakHours.hourlyBreakdown.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              No ticket arrival data recorded for selected date range.
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', height: '220px', paddingTop: '1.5rem' }}>
              {peakHours.hourlyBreakdown.map((item) => {
                const maxVol = Math.max(...peakHours.hourlyBreakdown.map((h) => h.count), 1);
                const heightPct = Math.max(10, Math.round((item.count / maxVol) * 100));
                return (
                  <div key={item.hour} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)' }}>{item.count}</span>
                    <div
                      style={{
                        width: '100%',
                        height: `${heightPct}%`,
                        background: item.hour === peakHours.rushHour ? 'linear-gradient(to top, var(--warning), #fbbf24)' : 'linear-gradient(to top, var(--primary), var(--accent))',
                        borderRadius: '6px 6px 0 0',
                        transition: 'height 0.5s ease'
                      }}
                    ></div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{item.hour}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Counter Staff Efficiency Ranking Table */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1.25rem' }}>Counter Staff Efficiency Performance</h3>

          {staffData.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              No staff activity events logged for this date range.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.65rem' }}>Staff Name</th>
                    <th style={{ padding: '0.65rem' }}>Served</th>
                    <th style={{ padding: '0.65rem' }}>Skipped</th>
                    <th style={{ padding: '0.65rem', textAlign: 'right' }}>Efficiency</th>
                  </tr>
                </thead>
                <tbody>
                  {staffData.map((st) => (
                    <tr key={st.staffId} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.75rem 0.65rem', fontWeight: 700, color: 'var(--text-main)' }}>{st.name}</td>
                      <td style={{ padding: '0.75rem 0.65rem', color: 'var(--success)', fontWeight: 700 }}>{st.completedCount}</td>
                      <td style={{ padding: '0.75rem 0.65rem', color: 'var(--warning)' }}>{st.skippedCount}</td>
                      <td style={{ padding: '0.75rem 0.65rem', textAlign: 'right', fontWeight: 800, color: 'var(--primary)' }}>
                        {st.efficiencyScore}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
