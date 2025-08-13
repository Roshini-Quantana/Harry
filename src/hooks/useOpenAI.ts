import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useOpenAI = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processWithOpenAI = async (prompt: string, model = "gpt-4.1-2025-04-14") => {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.functions.invoke('process-with-openai', {
        body: { prompt, model }
      });

      if (error) throw error;
      
      return data.result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process with OpenAI';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return {
    processWithOpenAI,
    loading,
    error,
  };
};