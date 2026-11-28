/** Query params accepted by `/memorize`. All values stay strings on the wire. */
export interface MemorizeSearchParams {
  /** TanStack's default parser JSON-parses numeric-looking values, so ids can
   * arrive as either strings or numbers; both are accepted. */
  deck_id?: string | number;
  course?: string | number;
  chapter?: string | number;
  lesson?: string | number;
}
