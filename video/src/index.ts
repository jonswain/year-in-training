import { registerRoot } from "remotion";
import { Root } from "./Root";
import { fontsReady } from "./theme";

// Scenes measure text to fit it, so nothing can be drawn until the fonts are in.
fontsReady.then(() => registerRoot(Root));
