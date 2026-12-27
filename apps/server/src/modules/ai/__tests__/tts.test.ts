import { expect, it } from "bun:test";
import { createTtsExecutor } from "../orchestrators/tts";

it("downloads completed speech without sending provider credentials to the audio host", async () => {
  const synthesize = createTtsExecutor("test", async (url, init) => {
    if (String(url).endsWith("/run")) {
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer test",
      );
      return Response.json({
        status: 10,
        output: { uri: "https://media.example.org/speech.wav" },
      });
    }
    expect(new Headers(init?.headers).has("authorization")).toBeFalse();
    return new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "audio/wav" },
    });
  });
  expect(await synthesize("hello")).toEqual({
    audio: "AQID",
    contentType: "audio/wav",
  });
});

it("stops when the speech provider rejects a task", async () => {
  const synthesize = createTtsExecutor("test", async () =>
    Response.json({ status: 11 }),
  );
  await expect(synthesize("hello")).rejects.toThrow("task failed");
});
