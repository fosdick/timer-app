import React from "react";
import Svg, { G, Path } from "react-native-svg";
import { FLOW_POSE_PATHS, FLOW_POSE_PROPS, type FlowPoseId } from "@/assets/data/flow-pose-paths";

/** How strongly yoga blocks show, behind the body: a prop, not part of the pose. */
const PROP_OPACITY = 0.35;

/** One mini-flow pose, drawn as a single outline, with its yoga blocks (if any) dimmer behind it. */
export function FlowPose({ pose, size, color }: { pose: FlowPoseId; size: number; color: string }) {
  const props = FLOW_POSE_PROPS[pose];
  return (
    <Svg width={size} height={size} viewBox="0 0 1600 1600">
      <G transform="translate(0,1600) scale(0.1,-0.1)">
        {props ? <Path d={props} fill={color} opacity={PROP_OPACITY} /> : null}
        <Path d={FLOW_POSE_PATHS[pose]} fill={color} />
      </G>
    </Svg>
  );
}
