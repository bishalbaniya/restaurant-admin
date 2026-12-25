if (import.meta.env.VITE_API_VERSION !== "1") void import("./platform");
else void import("./legacy");
