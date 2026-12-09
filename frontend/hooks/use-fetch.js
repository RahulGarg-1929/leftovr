import { useState } from "react";
import { toast } from "sonner";

// Calls a server action and tracks its loading state. Actions report problems
// by returning { success: false, error } (see lib/errors.js); those, and
// network failures, are shown as an error toast.
const useFetch = (cb) => {
  const [data, setData] = useState(undefined);
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState(null);

  const fn = async (...args) => {
    setLoading(true);
    setError(null);

    try {
      const response = await cb(...args);
      setData(response);
      if (response?.success === false && response.error) {
        setError(new Error(response.error));
        toast.error(response.error);
      }
    } catch (error) {
      setError(error);
      toast.error("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return { data, loading, error, fn, setData };
};

export default useFetch;
