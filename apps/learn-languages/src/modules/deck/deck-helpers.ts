import { Visibility } from "../../../generated/prisma/enums";

export function mapVisibility(v: string): "PRIVATE" | "PUBLIC" {
  if (v === "PUBLIC") return "PUBLIC";
  return "PRIVATE";
}

export function mapVisibilityToService(v: string | undefined): Visibility | undefined {
  if (v === "PUBLIC") return Visibility.PUBLIC;
  if (v === "PRIVATE") return Visibility.PRIVATE;
  return undefined;
}
