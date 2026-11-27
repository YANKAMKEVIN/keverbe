/// <reference types="vite/client" />
declare module '*.txt?raw' {
  const contenu: string;
  export default contenu;
}
