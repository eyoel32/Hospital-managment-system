import { api } from './axios';

export const notificationsApi = {
  list: async () => {
    const { data } = await api.get('/notifications');
    return data.data;
  },
  getUnreadCount: async () => {
    const { data } = await api.get('/notifications/unread-count');
    return data.data.unreadCount;
  },
  markAsRead: async (id) => {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data;
  },
  markAllAsRead: async () => {
    const { data } = await api.patch('/notifications/read-all');
    return data.data;
  },
};
