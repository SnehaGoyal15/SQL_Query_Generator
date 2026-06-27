import api from './api.js';
import { apiEndpoints } from '../constants/apiEndpoints.js';

function getErrorMessage(error, fallback = 'Request failed.') {
  return error?.response?.data?.message || error?.response?.data?.error?.message || error?.message || fallback;
}

export async function register(payload) {
  try {
    const { data } = await api.post(apiEndpoints.auth.register, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to register.'));
  }
}

export async function login(payload) {
  try {
    const { data } = await api.post(apiEndpoints.auth.login, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to login.'));
  }
}

export async function verifyOtp(payload) {
  try {
    const { data } = await api.post(apiEndpoints.auth.verifyOtp, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to verify OTP.'));
  }
}

export async function fetchCurrentUser() {
  try {
    const { data } = await api.get(apiEndpoints.auth.me);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to fetch current user.'));
  }
}
