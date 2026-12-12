// Art-directed ground normal in unrotated scene coordinates.
// The depth map is not metric geometry: roll follows the drawn shelf uprights,
// tilt approximates the visible floor normal and remains explicitly adjustable.
export function sceneGravity(state){
 const roll=(state.groundRoll??26)*Math.PI/180;
 const tilt=(state.groundTilt??28)*Math.PI/180;
 return [Math.sin(roll)*Math.sin(tilt),-Math.cos(roll)*Math.sin(tilt),-Math.cos(tilt)];
}
