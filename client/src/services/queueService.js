import axiosInstance from '../api/axiosInstance';

export const queueService = {
  getQueues: async () => {
    const response = await axiosInstance.get('/queues');
    return response.data;
  },

  getQueueById: async (id) => {
    const response = await axiosInstance.get(`/queues/${id}`);
    return response.data;
  },

  createQueue: async (queueData) => {
    const response = await axiosInstance.post('/queues', queueData);
    return response.data;
  },

  updateQueue: async (id, updateData) => {
    const response = await axiosInstance.patch(`/queues/${id}`, updateData);
    return response.data;
  },

  deleteQueue: async (id) => {
    const response = await axiosInstance.delete(`/queues/${id}`);
    return response.data;
  },

  getQueueTokens: async (queueId) => {
    const response = await axiosInstance.get(`/queues/${queueId}/tokens`);
    return response.data;
  },

  bookToken: async (queueId, tokenData) => {
    const response = await axiosInstance.post(`/queues/${queueId}/tokens`, tokenData);
    return response.data;
  }
};
