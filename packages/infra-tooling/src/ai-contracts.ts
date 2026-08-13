import { ExpectedError } from "./errors";

export type AiOperation =
  "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

export class AIGatewayError extends ExpectedError {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
    this.name = "AIGatewayError";
  }
}
