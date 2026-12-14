import * as React from "react";
import Svg, { Path, SvgProps } from "react-native-svg";

/**
 * Tab icon for My Sadhana: a cup with rising steam. The practice the app serves
 * is unhurried and seated, with tea, coffee or cacao at hand
 * (docs/product-direction.md), so the home of your daily practices is a cup.
 * Line-drawn at the same stroke weight as the other tab icons.
 */
export const SadhanaSvg = ({ color = "#000", ...props }: SvgProps & { color?: string }) => (
  <Svg width={28} height={28} viewBox="0 0 28 28" fill="none" {...props}>
    {/* steam */}
    <Path
      d="M10 8.5c-1.2-1.3 1.2-2.5 0-4M14 8.5c-1.2-1.3 1.2-2.5 0-4"
      stroke={color}
      strokeWidth={1.4}
      strokeLinecap="round"
    />
    {/* cup */}
    <Path
      d="M5 11.5h14v4.5a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-4.5Z"
      stroke={color}
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
    {/* handle */}
    <Path
      d="M19 13h1.5a2.5 2.5 0 0 1 0 5H19"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
    />
    {/* saucer */}
    <Path d="M4 24.5h18" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
  </Svg>
);
