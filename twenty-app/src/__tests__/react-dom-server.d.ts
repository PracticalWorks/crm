// The one react-dom/server call the tests make, typed here rather than adding
// @types/react-dom (and a yarn.lock change) to the uploaded app package.
declare module 'react-dom/server' {
  export function renderToStaticMarkup(element: import('react').ReactElement): string;
}
