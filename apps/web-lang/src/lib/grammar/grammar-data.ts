import rawManifest from "@/data/grammar/uyghur/manifest.json";
import { grammarPageSchema, manifestSchema } from "./grammar-schema";

export const manifest = manifestSchema.parse(rawManifest);
const pages = import.meta.glob("../../data/grammar/uyghur/{outlines,tables}/*.json", {
  import: "default",
});

export async function getUyghurPage(id: string) {
  const section = manifest.outlines.some((entry) => entry.id === id) ? "outlines" : "tables";
  const load = pages[`../../data/grammar/uyghur/${section}/${id}.json`];
  return load ? grammarPageSchema.parse(await load()) : undefined;
}
