import React from "react";
import { BODY, BOTTOM, C, profile } from "../theme";

/** Where to make one, under every scene. `watermark = false` in config.toml removes it. */
export const Watermark: React.FC = () =>
  profile.watermark ? (
    <div style={{ position: "absolute", top: BOTTOM + 18, width: "100%", textAlign: "center", font: `500 21px/1 ${BODY}`, letterSpacing: ".02em", color: C.ink3, opacity: 0.75 }}>{profile.watermark}</div>
  ) : null;
