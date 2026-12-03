/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  transpilePackages: ['@channel10/shared'],
  // Le client ne contient aucun secret : seule l'URL publique du serveur temps réel est exposée.
  env: {},
};
export default nextConfig;
