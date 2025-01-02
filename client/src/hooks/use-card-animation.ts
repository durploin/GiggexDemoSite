import { useState } from 'react';

export function useCardAnimation() {
  const [isAnimating, setIsAnimating] = useState(false);

  const animateToApplications = async (callback: () => void) => {
    setIsAnimating(true);

    // Execute the callback (apply action)
    callback();

    // Reset animation state after a delay
    setTimeout(() => {
      setIsAnimating(false);
    }, 500);
  };

  return {
    isAnimating,
    animateToApplications
  };
}