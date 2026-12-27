### Platform

A set of utilities that gather information about the current
platform and the different features it supports.

The `Platform` service detects the browser environment using the user agent and browser-specific
properties. Its flags describe the environment exposed to the application, not necessarily the
underlying device or operating system. For example, when a browser developer tools emulation
profile sends an Android user agent, `Platform.ANDROID` can be `true` even on a desktop computer.

The flags are evaluated when the service is instantiated. When changing the emulated user agent,
reload the application to observe the new values. Use feature detection rather than platform flags
when checking whether a specific browser capability is available.

<!-- example(cdk-platform-overview) -->
