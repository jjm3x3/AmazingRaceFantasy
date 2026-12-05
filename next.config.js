/** @type {import('next').NextConfig} */
const nextConfig = {
    transpilePackages: ["jose"],
    async rewrites() {
        return [
            // The design system (Storybook) is built into public/design-system
            // by `npm run build:design-system`.
            {
                source: "/design-system",
                destination: "/design-system/index.html"
            }
        ];
    }
};

module.exports = nextConfig;
