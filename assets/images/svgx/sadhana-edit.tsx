import * as React from "react";
import Svg, { Path } from "react-native-svg";

/**
 * Line icons for saving to and editing My Sadhana. Drawn here, like the other
 * icons in svgx, rather than taken from an icon font: they match the app's
 * 1.6-weight outline style and load with no font.
 */

/** A ribbon bookmark outline: "Save to My Sadhana" on each practice tab. */
export function BookmarkSvg({ color, size = 26 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 3.75h11a.75.75 0 0 1 .75.75v15.6a.4.4 0 0 1-.63.33L12 16.6l-5.62 3.83a.4.4 0 0 1-.63-.33V4.5a.75.75 0 0 1 .75-.75Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** A pencil: the edit target on the My Sadhana sphere. */
export function PencilSvg({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15.2 4.8 19.2 8.8M4 20l1-4.6L16.4 4a1.4 1.4 0 0 1 2 0l1.6 1.6a1.4 1.4 0 0 1 0 2L8.6 19Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
