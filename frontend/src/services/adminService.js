import api from './api.js';
import { apiEndpoints } from '../constants/apiEndpoints.js';

function getErrorMessage(error, fallback = 'Request failed.') {
  return error?.response?.data?.message || 
         error?.response?.data?.error?.message || 
         error?.message || 
         fallback;
}

export async function fetchUsers() {
  try {
    const { data } = await api.get(`${apiEndpoints.admin}/users`);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to load users.'));
  }
}

export async function fetchAdminStats() {
  try {
    const { data } = await api.get(`${apiEndpoints.admin}/stats`);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to load stats.'));
  }
}

export async function updateUserRole(userId, payload) {
  try {
    const { data } = await api.put(`${apiEndpoints.admin}/users/${userId}/role`, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to update user role.'));
  }
}

export async function updateSchema(payload) {
  try {
    const { data } = await api.post(`${apiEndpoints.admin}/schema`, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to update schema.'));
  }
}