import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { supabase } from './integrations/supabase/client';

// Global error handler for stale JWT tokens
window.addEventListener('unhandledrejection', async (event) => {
  const error = event.reason;
  
  // Check if this is a Supabase auth error with stale JWT
  if (error?.message?.includes('User from sub claim in JWT does not exist') ||
      (error?.body && typeof error.body === 'string' && 
       error.body.includes('User from sub claim in JWT does not exist'))) {
    
    console.log('Detected stale JWT token, performing client-side cleanup...');
    
    // Prevent the error from being logged to console
    event.preventDefault();
    
    try {
      // Clear local session data
      await supabase.auth.signOut();
    } catch (signOutError) {
      // If signOut also fails, just clear local storage manually
      localStorage.clear();
      sessionStorage.clear();
    }
    
    // Force redirect to auth page
    window.location.href = '/auth';
  }
});

createRoot(document.getElementById("root")!).render(<App />);
