import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { SQLDisplay } from '../components/ui/SQLDisplay.jsx';
import { QueryOptimizerPanel } from '../components/ui/QueryOptimizerPanel.jsx';
import { SecurityAdvisory } from '../components/ui/SecurityAdvisory.jsx';
import { useSQLGenerator } from '../hooks/useSQLGenerator.js';

export default function SqlGenerator() {
  const [prompt, setPrompt] = useState('Show all employees whose salary is greater than 50000');
  const { loading, result, run } = useSQLGenerator();

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      await run({ prompt });
      toast.success('SQL draft created.');
    } catch (error) {
      toast.error(error.message || 'Unable to generate SQL.');
    }
  };

  const generated = result?.data || null;

  return (
    <div className="stack">
      <Card>
        <span className="pill">SQL generator</span>
        <h1>Draft a query from plain English</h1>
        <p className="muted">The scaffold already wires in validation, optimization, and security review panels.</p>

        <form className="form" onSubmit={handleSubmit}>
          <label className="stack">
            <span className="badge">Prompt</span>
            <textarea className="app-textarea" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </label>
          <Button type="submit" disabled={loading}>
            {loading ? 'Generating...' : 'Generate SQL'}
          </Button>
        </form>
      </Card>

      <div className="split">
        <SQLDisplay result={generated} />
        <div className="stack">
          <QueryOptimizerPanel suggestions={generated?.optimization?.suggestions || []} />
          <SecurityAdvisory
            warnings={[
              ...(generated?.security?.promptWarnings || []),
              ...(generated?.security?.sqlWarnings || [])
            ]}
          />
        </div>
      </div>
    </div>
  );
}

