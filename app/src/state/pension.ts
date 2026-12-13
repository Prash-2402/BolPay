// The answers given to the pension questions, in memory only: never in an address, a log or storage.
import { create } from 'zustand';

export const usePension = create<{ answers: Record<string, any> | null }>(() => ({ answers: null }));
