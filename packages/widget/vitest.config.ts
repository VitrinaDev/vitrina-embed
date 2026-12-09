import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: false,
    include: ['test/**/*.test.ts'],
    environmentOptions: {
      // The widget injects a Google Fonts <link> into document.head, and
      // happy-dom would happily go and FETCH it. The suite must never touch the
      // network: what is under test is that the <link> is there, exactly once,
      // pointing at the right stylesheet — not that Google is up.
      happyDOM: {
        settings: {
          disableCSSFileLoading: true,
          // Same rule for iframes (embed#54): the iframe helper's suite puts
          // frames pointing at the API on the page; their src is asserted,
          // never loaded.
          disableIframePageLoading: true,
        },
      },
    },
  },
});
