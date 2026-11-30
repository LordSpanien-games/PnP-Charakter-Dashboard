import '@testing-library/jest-dom/vitest';
import {cleanup} from '@testing-library/react';
import {afterEach} from 'vitest';

afterEach(() => {
  // React-Baum nach jedem Test abbauen, damit Tests nicht voneinander abhaengen.
  cleanup();

  // jsdom wird pro Testdatei neu aufgebaut, nicht pro Test.
  // localStorage daher nach jedem Test leeren.
  try {
    localStorage.clear();
  } catch {
    // localStorage ist nicht in jeder Testumgebung verfuegbar.
  }
});
