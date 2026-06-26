import { useState, useEffect } from 'react';

export function useTheme() {
  const [isLightMode, setIsLightMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('pomah_theme');
    if (savedTheme === 'light') {
      setIsLightMode(true);
      document.documentElement.classList.add('light-theme');
    } else {
      setIsLightMode(false);
      document.documentElement.classList.remove('light-theme');
    }
  }, []);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const newVal = !prev;
      if (newVal) {
        localStorage.setItem('pomah_theme', 'light');
        document.documentElement.classList.add('light-theme');
      } else {
        localStorage.setItem('pomah_theme', 'dark');
        document.documentElement.classList.remove('light-theme');
      }
      return newVal;
    });
  };

  return { isLightMode, toggleTheme };
}
