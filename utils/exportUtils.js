export const convertToCSV = (data, fields) => {
  if (!data || !Array.isArray(data) || data.length === 0) {
    return 'No data available for export\n';
  }

  // Determine headers
  const headers = fields || Object.keys(data[0]);
  const csvRows = [];

  // Write header line
  csvRows.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','));

  // Write row data lines
  data.forEach((row) => {
    const values = headers.map((header) => {
      let val = row[header];
      if (val === undefined || val === null) val = '';
      if (typeof val === 'object') val = JSON.stringify(val);
      const valString = String(val).replace(/"/g, '""');
      return `"${valString}"`;
    });
    csvRows.push(values.join(','));
  });

  return csvRows.join('\n');
};
