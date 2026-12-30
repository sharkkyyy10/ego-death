import { FlatCard } from "./flat.ts";
import { CardRenderer } from "./renderer.ts";

let webgl: boolean | null = null;

/** Asks once, because every attempt takes one of the few contexts a browser allows. */
function hasWebgl(): boolean {
  if (webgl === null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl;
}

/** The holographic card, or the flat one where the browser has no WebGL or refuses another context. */
export function makeCard(width: number, height: number, faceWidth: number): CardRenderer | FlatCard {
  if (hasWebgl()) {
    try {
      return new CardRenderer(width, height, faceWidth);
    } catch {
      // For example too many open cards.
    }
  }
  return new FlatCard(width, height, faceWidth);
}
