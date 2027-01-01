import type { NextConfig } from "next";

const config: NextConfig = {
  // This app sits beside the main one, so tell Next where its own root is
  turbopack: { root: import.meta.dirname },
};

export default config;
