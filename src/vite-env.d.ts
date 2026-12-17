/// <reference types="vite/client" />

declare module 'virtual:images' {
  const images: Record<string, { src: string; width?: number; height?: number }>;
  export default images;
}
