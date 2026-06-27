import { useEffect } from 'react';
import { Card } from '../components/common/Card.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { HistoryItem } from '../components/ui/HistoryItem.jsx';
import { useHistory } from '../hooks/useHistory.js';

export default function History() {
  const { load, loading, items } = useHistory();

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <div className="stack">
      <Card>
        <span className="pill">History</span>
        <h1>Review recent prompts and generated SQL</h1>
      </Card>

      {loading ? (
        <Loader />
      ) : (
        <div className="stack">
          {items.map((item) => (
            <HistoryItem key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

