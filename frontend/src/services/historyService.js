import api from './api.js';
import { apiEndpoints } from '../constants/apiEndpoints.js';

function getErrorMessage(error, fallback = 'Request failed.') {
  return error?.response?.data?.message || error?.response?.data?.error?.message || error?.message || fallback;
}

export async function fetchHistory() {
  try {
    const { data } = await api.get(apiEndpoints.history);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to load history.'));
  }
}

export async function saveHistoryEntry(payload) {
  try {
    const { data } = await api.post(apiEndpoints.history, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to save history.'));
  }
}

export async function updateHistoryEntry(id, payload) {
  try {
    const { data } = await api.patch(`${apiEndpoints.history}/${id}`, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to update history.'));
  }
}

export async function fetchHistoryItem(id) {
  try {
    const { data } = await api.get(`${apiEndpoints.history}/${id}`);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to load history item.'));
  }
}
