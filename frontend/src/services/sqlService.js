import api from './api.js';
import { apiEndpoints } from '../constants/apiEndpoints.js';

function getErrorMessage(error, fallback = 'Request failed.') {
  return error?.response?.data?.message || error?.response?.data?.error?.message || error?.message || fallback;
}

export async function generateSql(payload) {
  try {
    const { data } = await api.post(apiEndpoints.sql.generate, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to generate SQL.'));
  }
}

export async function explainSql(payload) {
  try {
    const { data } = await api.post(apiEndpoints.sql.explain, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to explain SQL.'));
  }
}

export async function validateSql(payload) {
  try {
    const { data } = await api.post(apiEndpoints.sql.validate, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to validate SQL.'));
  }
}

export async function fetchAlternatives(payload) {
  try {
    const { data } = await api.post(apiEndpoints.sql.alternatives, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to generate alternatives.'));
  }
}

export async function executeSql(payload) {
  try {
    const { data } = await api.post(apiEndpoints.sql.execute, payload);
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to execute SQL.'));
  }
}
