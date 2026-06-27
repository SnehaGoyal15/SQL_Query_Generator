import { createContext, useContext, useState } from 'react';

const SQLContext = createContext(null);

export function SQLProvider({ children }) {
  const [result, setResult] = useState(null);

  return (
    <SQLContext.Provider value={{ result, setResult }}>
      {children}
    </SQLContext.Provider>
  );
}

export function useSQLContext() {
  const context = useContext(SQLContext);

  if (!context) {
    throw new Error('useSQLContext must be used within SQLProvider');
  }

  return context;
}

