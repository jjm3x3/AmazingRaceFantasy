// PHASE_DEVELOPMENT_SERVER from next/constants (`next dev`).
const PHASE_DEVELOPMENT_SERVER = "phase-development-server";

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => ({
    transpilePackages: ["jose"],
    async redirects() {
        if (phase !== PHASE_DEVELOPMENT_SERVER) {
            return [];
        }
        return [
            // Local dev only: `npm run dev` builds the design system (Storybook)
            // into public/design-system. Its index.html uses relative links, so
            // it has to load from inside /design-system/.
            {
                source: "/design-system",
                destination: "/design-system/index.html",
                permanent: false
            }
        ];
    }
});
