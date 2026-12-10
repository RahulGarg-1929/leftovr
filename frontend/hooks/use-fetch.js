import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// Calls a server action and tracks its loading state. Actions report problems
// by returning { success: false, error } (see lib/errors.js); those, and
// network failures, are shown as an error toast.
//
// `fn` keeps the same identity across renders, so it is safe to list in
// effect dependencies, and it resolves to the action's response (or
// undefined after a network failure) so callers can react to the result
// right where they made the call.
const useFetch = (cb) => {
  const [data, setData] = useState(undefined);
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState(null);

  const cbRef = useRef(cb);
  useEffect(() => {
    cbRef.current = cb;
  }, [cb]);

  const fn = useCallback(async (...args) => {
    setLoading(true);
    setError(null);

    try {
      const response = await cbRef.current(...args);
      setData(response);
      if (response?.success === false && response.error) {
        setError(new Error(response.error));
        toast.error(response.error);
      }
      return response;
    } catch (error) {
      setError(error);
      toast.error("Something went wrong. Please check your connection and try again.");
      return undefined;
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, loading, error, fn, setData };
};

export default useFetch;
