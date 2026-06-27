import { useState } from 'react';
import { fetchHistory } from '../services/historyService.js';

export function useHistory() {
  const [state, setState] = useState({
    loading: false,
    error: null,
    items: []
  });

  const load = async () => {
    setState((current) => ({ ...current, loading: true, error: null }));

    try {
      const result = await fetchHistory();
      setState({
        loading: false,
        error: null,
        items: result.data || []
      });
      return result;
    } catch (error) {
      setState({ loading: false, error, items: [] });
      throw error;
    }
  };

  return {
    ...state,
    load
  };
}

