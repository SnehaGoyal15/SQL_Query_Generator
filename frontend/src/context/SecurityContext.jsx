import { createContext, useContext, useState } from 'react';

const SecurityContext = createContext(null);

export function SecurityProvider({ children }) {
  const [warnings, setWarnings] = useState([]);

  return (
    <SecurityContext.Provider value={{ warnings, setWarnings }}>
      {children}
    </SecurityContext.Provider>
  );
}

export function useSecurityContext() {
  const context = useContext(SecurityContext);

  if (!context) {
    throw new Error('useSecurityContext must be used within SecurityProvider');
  }

  return context;
}

