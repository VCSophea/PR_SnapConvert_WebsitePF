/** fill("{from} to {to}", { from: "JPG", to: "PNG" }) */
export const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
