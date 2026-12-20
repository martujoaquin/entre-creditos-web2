import React, { useEffect, useState } from 'react';

export default function ClubLoading({ className, children }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(true), 300);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <div className="club-loading">
      {visible && <p className={className} role="status">{children}</p>}
    </div>
  );
}
