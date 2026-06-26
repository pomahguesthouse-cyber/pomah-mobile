import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { App } from '@capacitor/app';

// Stack of registered back button handlers.
// Handlers return true if they handled the event (consumed it), or false to bubble up.
const backHandlers: Array<() => boolean> = [];

export const registerBackHandler = (handler: () => boolean) => {
  backHandlers.push(handler);
  return () => {
    const index = backHandlers.indexOf(handler);
    if (index !== -1) {
      backHandlers.splice(index, 1);
    }
  };
};

export default function BackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;

    const setupListener = async () => {
      const listener = await App.addListener('backButton', ({ canGoBack: _canGoBack }) => {
        if (!active) return;

        // 1. Try to run registered component/modal handlers (last in, first out)
        for (let i = backHandlers.length - 1; i >= 0; i--) {
          const handled = backHandlers[i]();
          if (handled) {
            return; // Handled! Stop propagation.
          }
        }

        // 2. Default routing logic
        if (location.pathname === '/' || location.pathname === '') {
          // On dashboard/home: minimize the app
          App.minimizeApp();
        } else {
          // Navigate back
          navigate(-1);
        }
      });
      return listener;
    };

    const listenerPromise = setupListener();

    return () => {
      active = false;
      listenerPromise.then(l => l.remove());
    };
  }, [location.pathname, navigate]);

  return null;
}
