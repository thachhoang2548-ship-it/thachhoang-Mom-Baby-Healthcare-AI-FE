/**
 * ===================================================================
 * [MODEL] Auth Service
 * ===================================================================
 * Gọi API liên quan đến xác thực người dùng.
 * Backend: .NET
 * ===================================================================
 */
import axiosClient from '../api/axiosClient';

const authService = {
  // ─── .NET Backend APIs ───

  login: async (email, password) => {
    const response = await axiosClient.post('/api/auth/login', { email, password });
    return response.data; // Returns ApiResponse<AuthResponseDto>
  },

  // acquisition: nguồn đăng ký (UTM lần chạm đầu) hoặc null, xem src/utils/acquisition.js
  register: async (email, password, fullName, acquisition = null) => {
    const response = await axiosClient.post('/api/auth/register', { email, password, fullName, acquisition });
    return response.data; // Returns ApiResponse<AuthResponseDto>
  },

  logout: async () => {
    const response = await axiosClient.post('/api/auth/logout');
    return response.data;
  },

  refresh: async (refreshToken) => {
    const response = await axiosClient.post('/api/auth/refresh', { refreshToken });
    return response.data;
  },
};

export default authService;
