# Baresto platform console

Set `VITE_RESTAURANT_ORIGIN` to the staff website origin at build time. All restaurant records link to the same sign-in page. Give staff the restaurant name shown on the record. Configure operator username and password hash on the backend.


Use Bun 1.3.14. Copy .env.example to .env and run bun install --frozen-lockfile, bun run check, bun run test and bun run build. Run bun run dev locally at http://127.0.0.1:5174. Deploy dist or run docker build -t baresto-admin . and use port 80 behind TLS. Platform enrollment and secrets belong on the API host.

## V2 platform build

Set VITE_API_VERSION=2 before bun run dev or bun run build. Docker accepts --build-arg VITE_API_VERSION=2. V2 is the default. Version 1 is available only for transition testing against Django. V2 sends requests only to the current origin. Route /api/v2/platform/ to Bun at the HTTPS ingress before the static site fallback. Set the corresponding backend PLATFORM_ORIGIN to the exact browser origin. No operator secrets belong in Vite. The development proxy targets loopback port 3309 and accepts a local PLATFORM_PROXY override.

Replace contracts/openapi-v2.json with the published API artifact and run bun run contracts. To run e2e/platform-v2.spec.ts against an empty disposable deployment, provide PLATFORM_ORIGIN, PLATFORM_USER, TEST_PASSWORD and a fresh six-digit TEST_CODE in a private test environment. Set CHROMIUM_PATH if Chromium is installed elsewhere. Run bunx playwright test e2e/platform-v2.spec.ts. This test creates and activates valley-cafe. Never target a real deployment.


## Related private repositories

[API](https://github.com/bishalbaniya/restaurant-backend) · [Staff web](https://github.com/bishalbaniya/restaurant-web) · [Super admin](https://github.com/bishalbaniya/restaurant-admin) · [Expo app](https://github.com/bishalbaniya/restaurant-mobile)

Each project installs and builds independently. Apply the API migrations before updating clients.
