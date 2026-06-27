import { useState } from 'react';
import { generateSql } from '../services/sqlService.js';

export function useSQLGenerator() {
  const [state, setState] = useState({
    loading: false,
    error: null,
    result: null
  });

  const run = async (payload) => {
    setState((current) => ({ ...current, loading: true, error: null }));

    try {
      const result = await generateSql(payload);
      setState({ loading: false, error: null, result });
      return result;
    } catch (error) {
      setState({ loading: false, error, result: null });
      throw error;
    }
  };

  return {
    ...state,
    run
  };
}

