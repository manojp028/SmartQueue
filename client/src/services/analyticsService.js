import axiosInstance from '../api/axiosInstance';

export const analyticsService = {
  getSummary: async (params = {}) => {
    const response = await axiosInstance.get('/analytics/summary', { params });
    return response.data;
  },

  getDepartmentAnalytics: async (params = {}) => {
    const response = await axiosInstance.get('/analytics/departments', { params });
    return response.data;
  },

  getStaffAnalytics: async (params = {}) => {
    const response = await axiosInstance.get('/analytics/staff', { params });
    return response.data;
  },

  getPeakHours: async (params = {}) => {
    const response = await axiosInstance.get('/analytics/peak-hours', { params });
    return response.data;
  },

  getPredictions: async (queueId) => {
    const response = await axiosInstance.get(`/analytics/predictions/${queueId}`);
    return response.data;
  },

  exportCSVReport: async (params = {}) => {
    const response = await axiosInstance.get('/analytics/export', {
      params: { ...params, format: 'csv' },
      responseType: 'blob'
    });
    
    // Create direct download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `smartqueue_analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
};
