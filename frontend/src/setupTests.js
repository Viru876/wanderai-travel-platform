// Vitest setup: extend expect with @testing-library/jest-dom matchers.
import '@testing-library/jest-dom/vitest';

// jsdom does not implement IntersectionObserver, which framer-motion's
// `whileInView` relies on. Provide a no-op stub so components that animate on
// scroll (e.g. PlanCard) can mount in the test environment.
if (typeof globalThis.IntersectionObserver === 'undefined') {
  class IntersectionObserverStub {
    constructor(callback) {
      this.callback = callback;
    }

    observe() {}

    unobserve() {}

    disconnect() {}

    takeRecords() {
      return [];
    }
  }

  globalThis.IntersectionObserver = IntersectionObserverStub;
  globalThis.IntersectionObserverEntry = globalThis.IntersectionObserverEntry ?? class {};
}
