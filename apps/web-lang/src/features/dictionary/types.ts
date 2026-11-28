/** Search params accepted by `/dictionary` (TanStack Router validateSearch). */
export interface DictionarySearchParams {
  q?: string;
  ql?: string;
  dl?: string;
  mode?: "reading";
}
