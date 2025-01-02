import { useState } from 'react';
import { useLocation } from 'wouter';

export function useCardAnimation() {
  const [isAnimating, setIsAnimating] = useState(false);
  const [, setLocation] = useLocation();

  const animateToApplications = async (callback: () => void) => {
    setIsAnimating(true);
    
    // Small delay to ensure smooth animation
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setIsAnimating(false);
    callback();
    
    // Navigate to applications page after the animation
    setTimeout(() => {
      setLocation('/applications');
    }, 100);
  };

  return {
    isAnimating,
    animateToApplications
  };
}
