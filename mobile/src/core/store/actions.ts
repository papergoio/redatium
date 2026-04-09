import { createAction } from '@reduxjs/toolkit';

/**
 * Global logout action that all reducers listen to
 * This action will reset all slices to their initial state
 */
export const logoutAction = createAction('LOGOUT');
