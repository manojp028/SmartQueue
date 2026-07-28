export const formatMinutes = (mins) => {
  if (mins === undefined || mins === null || isNaN(mins)) return '0 mins';
  if (mins < 1) return 'Less than a min';
  if (mins === 1) return '1 min';
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours} hr ${remainingMins} mins`;
  }
  return `${mins} mins`;
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  const d = new Date(dateString);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'WAITING': return 'badge-waiting';
    case 'CALLED': return 'badge-called';
    case 'SERVING': return 'badge-serving';
    case 'COMPLETED': return 'badge-completed';
    case 'MISSED': return 'badge-missed';
    case 'CANCELLED': return 'badge-cancelled';
    case 'OPEN': return 'badge-open';
    case 'PAUSED': return 'badge-paused';
    case 'CLOSED': return 'badge-closed';
    default: return 'badge-completed';
  }
};
