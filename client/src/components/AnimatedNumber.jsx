import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { formatCurrency } from '../utils/formatters';

export default function AnimatedNumber({
  value,
  currency = null,
  className = '',
}) {
  const numericTarget = Number(value) || 0;
  const prevValueRef = useRef(numericTarget);
  const [displayValue, setDisplayValue] = useState(numericTarget);

  useEffect(() => {
    const startVal = prevValueRef.current;
    if (startVal === numericTarget) {
      setDisplayValue(numericTarget);
      return;
    }

    const controls = animate(startVal, numericTarget, {
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(currency ? Math.round(latest * 100) / 100 : Math.round(latest));
      },
      onComplete: () => {
        prevValueRef.current = numericTarget;
        setDisplayValue(numericTarget);
      },
    });

    return () => controls.stop();
  }, [numericTarget, currency]);

  return (
    <span className={className}>
      {currency ? formatCurrency(displayValue, currency) : displayValue}
    </span>
  );
}
