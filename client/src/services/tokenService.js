import axiosInstance from '../api/axiosInstance';

export const tokenService = {
  getTokenById: async (id) => {
    const response = await axiosInstance.get(`/tokens/${id}`);
    return response.data;
  },

  updateTokenStatus: async (id, statusData) => {
    const response = await axiosInstance.patch(`/tokens/${id}/status`, statusData);
    return response.data;
  }
};
