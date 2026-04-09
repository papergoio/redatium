import { useState, useCallback } from 'react';

interface ErrorModalState {
  visible: boolean;
  title?: string;
  message: string;
}

/**
 * Hook to manage error modal state
 * @returns Object with modal state and control functions
 */
export const useErrorModal = () => {
  const [errorState, setErrorState] = useState<ErrorModalState>({
    visible: false,
    title: undefined,
    message: '',
  });

  /**
   * Show error modal with message
   * @param message Error message to display
   * @param title Optional custom title
   */
  const showError = useCallback((message: string, title?: string) => {
    setErrorState({
      visible: true,
      title,
      message,
    });
  }, []);

  /**
   * Show error from exception/error object
   * @param error Error object or exception from API
   * @param fallbackMessage Optional fallback message if error has no message
   */
  const showErrorFromException = useCallback((error: any, fallbackMessage = 'An unexpected error occurred') => {
    let errorMessage = fallbackMessage;

    if (error?.message) {
      errorMessage = error.message;
    } else if (error?.data?.exception?.description) {
      errorMessage = error.data.exception.description;
    } else if (typeof error === 'string') {
      errorMessage = error;
    }

    setErrorState({
      visible: true,
      title: 'Something went wrong',
      message: errorMessage,
    });
  }, []);

  /**
   * Hide error modal
   */
  const hideError = useCallback(() => {
    setErrorState({
      visible: false,
      title: undefined,
      message: '',
    });
  }, []);

  return {
    errorState,
    showError,
    showErrorFromException,
    hideError,
  };
};
