import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Input } from '../components/common/Input.jsx';
import { explainSql } from '../services/sqlService.js';

export default function QueryExplanation() {
  const [sql, setSql] = useState('SELECT * FROM employees WHERE salary > 50000;');
  const [explanation, setExplanation] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await explainSql({ sql });
      setExplanation(response?.data?.explanation || 'No explanation returned.');
      toast.success('Explanation prepared.');
    } catch (error) {
      toast.error(error.message || 'Unable to explain SQL.');
    }
  };

  return (
    <div className="stack">
      <Card>
        <span className="pill">Explain SQL</span>
        <h1>Translate a query into plain English</h1>

        <form className="form" onSubmit={handleSubmit}>
          <label className="stack">
            <span className="badge">SQL</span>
            <textarea className="app-textarea" value={sql} onChange={(event) => setSql(event.target.value)} />
          </label>
          <Button type="submit">Explain query</Button>
        </form>
      </Card>

      <Card>
        <h3>Explanation</h3>
        <p className="muted">{explanation || 'The explanation will appear here.'}</p>
      </Card>
    </div>
  );
}

