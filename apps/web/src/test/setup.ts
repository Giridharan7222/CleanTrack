import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount between tests so queries in one test cannot find another's DOM.
afterEach(() => {
  cleanup();
});
